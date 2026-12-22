import { BadRequestException, ConflictException, ForbiddenException, HttpException, HttpStatus, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Request, Response } from 'express';
import type { PoolClient } from 'pg';
import { adminConfiguration, productionDeployment } from './account-config';
import { Database } from './database';
import { LoginLimit } from './login-limit';
import { PasswordResetMail } from './password-reset-mail';

const derive = promisify(scrypt);
const cookieName = 'p38_session';
const sessionLifetime = 7 * 24 * 60 * 60 * 1000;
const adminDomain = /@admin\./;
const invalidReset = 'Codul de resetare este invalid sau a expirat.';
const registrationConflict = 'Adresa de e-mail nu este disponibilă pentru înregistrare.';
const geocodeLimit = { windowSeconds: 60, attemptLimit: 30 };

interface Account {
  id: string;
  email: string;
  role: 'user' | 'admin';
  grade: string | null;
  address: string;
  options: string[];
}

interface AccountRecord extends Account {
  password_hash: string;
}

async function passwordHash(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = await derive(password, salt, 64) as Buffer;
  return `${salt}:${derived.toString('hex')}`;
}

async function verifyPassword(password: string, stored?: string): Promise<boolean> {
  const [salt, expectedHex] = stored?.split(':') ?? ['0'.repeat(32), '0'.repeat(128)];
  const expected = Buffer.from(expectedHex, 'hex');
  const derived = await derive(password, salt, 64) as Buffer;
  return timingSafeEqual(derived, expected) && stored !== undefined;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function sessionToken(request: Request) {
  return request.headers.cookie?.match(/(?:^|;\s*)p38_session=([\da-f]{64})(?:;|$)/)?.[1];
}

@Injectable()
export class Accounts {
  private readonly loginLimit: LoginLimit;
  private readonly logger = new Logger(Accounts.name);

  constructor(private readonly db: Database, private readonly resetMail: PasswordResetMail) {
    this.loginLimit = new LoginLimit(db);
  }

  adminLoginHint() {
    return { email: process.env.ADMIN_EMAIL?.trim().toLowerCase() || null };
  }

  async register(email: string, password: string) {
    if (adminDomain.test(email) || email === adminConfiguration()?.email) throw new ConflictException(registrationConflict);
    return this.db.transaction(async client => {
      await this.lockRegistration(client, email);
      const unavailable = await client.query(`
        SELECT 1 FROM p38_users WHERE email=$1
        UNION ALL
        SELECT 1 FROM p38_admin_invitations WHERE email=$1 AND expires_at>clock_timestamp()
        LIMIT 1
      `, [email]);
      if (unavailable.rowCount) throw new ConflictException(registrationConflict);
      const result = await client.query<AccountRecord>(`
        INSERT INTO p38_users(id, email, password_hash, role) VALUES ($1,$2,$3,'user')
        ON CONFLICT (email) DO NOTHING RETURNING id, email, role, grade::text, address, options, password_hash
      `, [randomUUID(), email, await passwordHash(password)]);
      if (!result.rows[0]) throw new ConflictException(registrationConflict);
      return result.rows[0];
    });
  }

  private async lockRegistration(client: PoolClient, email: string) {
    await client.query('SELECT pg_advisory_xact_lock(931039, hashtext($1))', [email]);
  }

  async authenticate(email: string, password: string) {
    const result = await this.db.query<AccountRecord>(`
      SELECT id, email, password_hash, role, grade::text, address, options FROM p38_users WHERE email=$1
    `, [email]);
    const account = result.rows[0];
    if (!await verifyPassword(password, account?.password_hash)) {
      throw new UnauthorizedException('E-mail sau parolă incorectă.');
    }
    return account;
  }

  async inviteAdmin(email: string) {
    const code = randomBytes(32).toString('hex');
    const { rows } = await this.db.transaction(async client => {
      await this.lockRegistration(client, email);
      const existing = await client.query('SELECT 1 FROM p38_users WHERE email=$1', [email]);
      if (existing.rowCount || email === adminConfiguration()?.email) throw new ConflictException(registrationConflict);
      return client.query<{ expires_at: Date }>(`
        INSERT INTO p38_admin_invitations (token_hash, email, expires_at)
        VALUES ($1,$2,clock_timestamp() + interval '24 hours') RETURNING expires_at
      `, [hashToken(code), email]);
    });
    return { code, expiresAt: rows[0].expires_at };
  }

  async registerAdmin(email: string, password: string, code: string, request: Request, response: Response) {
    const { user, token } = await this.db.transaction(async (client) => {
      await this.lockRegistration(client, email);
      const invitation = await client.query(`
        DELETE FROM p38_admin_invitations
        WHERE token_hash=$1 AND email=$2 AND expires_at>clock_timestamp()
      `, [hashToken(code), email]);
      if (!invitation.rowCount) throw new BadRequestException('Codul de invitație este invalid sau a expirat.');
      const existing = await client.query('SELECT 1 FROM p38_users WHERE email=$1', [email]);
      if (existing.rowCount) throw new ConflictException(registrationConflict);
      const result = await client.query<Account>(`
        INSERT INTO p38_users(id, email, password_hash, role) VALUES ($1,$2,$3,'admin')
        ON CONFLICT (email) DO NOTHING RETURNING id, email, role, grade::text, address, options
      `, [randomUUID(), email, await passwordHash(password)]);
      const user = result.rows[0];
      if (!user) throw new ConflictException(registrationConflict);
      return { user, token: await this.saveSession(client, request, user.id) };
    });
    this.setSessionCookie(request, response, token);
    return user;
  }

  async limitRequest(request: Request, response: Response,
    action: 'login' | 'register' | 'admin-register' | 'reset' | 'confirm' | 'change' | 'geocode' = 'login') {
    const ip = request.ip ?? request.socket.remoteAddress ?? '';
    const retryAfter = await this.loginLimit.retryAfter(hashToken(`${action}:${ip}`),
      action === 'geocode' ? geocodeLimit : undefined);
    if (retryAfter === 0) return;
    response.setHeader('Retry-After', String(retryAfter));
    const message = action === 'geocode' ? 'Prea multe cereri de geocodare. Încearcă din nou mai târziu.' :
      'Prea multe încercări de autentificare. Încearcă din nou mai târziu.';
    throw new HttpException(message,
      HttpStatus.TOO_MANY_REQUESTS);
  }

  async requestPasswordReset(email: string) {
    this.resetMail.requireConfigured();
    const code = randomBytes(32).toString('hex');
    const tokenHash = hashToken(code);
    const { rows: [reset] } = await this.db.query<{ user_id: string }>(`
      INSERT INTO p38_password_resets (user_id, token_hash, expires_at)
      SELECT id, $2, clock_timestamp() + interval '15 minutes'
      FROM p38_users WHERE email=$1 AND role='user' AND email NOT LIKE '%@admin.%'
      FOR UPDATE
      ON CONFLICT (user_id) DO UPDATE SET token_hash=excluded.token_hash, expires_at=excluded.expires_at
      WHERE p38_password_resets.expires_at <= clock_timestamp() + interval '14 minutes'
      RETURNING user_id
    `, [email, tokenHash]);
    if (reset) {
      // SMTP latency stays outside the response so every address receives the same acknowledgement.
      void this.resetMail.send(email, code).catch(async () => {
        this.logger.warn('Trimiterea codului de resetare prin SMTP a eșuat.');
        await this.db.query('DELETE FROM p38_password_resets WHERE user_id=$1 AND token_hash=$2',
          [reset.user_id, tokenHash]).catch(() => this.logger.warn('Codul de resetare nu a putut fi revocat.'));
      });
    }
  }

  async resetPassword(email: string, code: string, password: string) {
    await this.db.transaction(async client => {
      const { rows: [account] } = await client.query<{ id: string }>(`
        SELECT id FROM p38_users WHERE email=$1 AND role='user' AND email NOT LIKE '%@admin.%' FOR UPDATE
      `, [email]);
      if (!account) throw new BadRequestException(invalidReset);
      const consumed = await client.query(`
        DELETE FROM p38_password_resets WHERE user_id=$1 AND token_hash=$2 AND expires_at>clock_timestamp()
      `, [account.id, hashToken(code)]);
      if (!consumed.rowCount) throw new BadRequestException(invalidReset);
      await client.query('UPDATE p38_users SET password_hash=$2 WHERE id=$1', [account.id, await passwordHash(password)]);
      await client.query('DELETE FROM p38_sessions WHERE user_id=$1', [account.id]);
    });
  }

  async changePassword(request: Request, currentPassword: string, password: string) {
    const user = await this.require(request);
    const tokenHash = hashToken(sessionToken(request)!);
    await this.db.transaction(async client => {
      const { rows: [account] } = await client.query<Pick<AccountRecord, 'role' | 'email' | 'password_hash'>>(
        'SELECT role, email, password_hash FROM p38_users WHERE id=$1 FOR UPDATE', [user.id]);
      const session = await client.query(`
        SELECT 1 FROM p38_sessions WHERE user_id=$1 AND token_hash=$2 AND expires_at>clock_timestamp() FOR UPDATE
      `, [user.id, tokenHash]);
      if (!session.rowCount) throw new UnauthorizedException('Autentifică-te pentru a continua.');
      if (account.role !== 'user' || adminDomain.test(account.email)) {
        throw new ForbiddenException('Această opțiune este disponibilă pentru conturile de elev.');
      }
      if (!await verifyPassword(currentPassword, account.password_hash)) {
        throw new UnauthorizedException('Parola actuală este incorectă.');
      }
      await client.query('UPDATE p38_users SET password_hash=$2 WHERE id=$1', [user.id, await passwordHash(password)]);
      await client.query('DELETE FROM p38_password_resets WHERE user_id=$1', [user.id]);
      await client.query('DELETE FROM p38_sessions WHERE user_id=$1 AND token_hash<>$2', [user.id, tokenHash]);
    });
  }

  async current(request: Request): Promise<Account | null> {
    const token = sessionToken(request);
    if (!token) return null;
    const result = await this.db.query<Account>(`
      SELECT u.id, u.email, u.role, u.grade::text, u.address, u.options
      FROM p38_users u JOIN p38_sessions s ON u.id=s.user_id
      WHERE s.token_hash=$1 AND s.expires_at>now()
    `, [hashToken(token)]);
    return result.rows[0] ?? null;
  }

  async require(request: Request, admin = false) {
    const user = await this.current(request);
    if (!user) throw new UnauthorizedException('Autentifică-te pentru a continua.');
    if (admin && user.role !== 'admin') throw new ForbiddenException('Ai nevoie de acces de administrator.');
    return user;
  }

  private async saveSession(client: PoolClient, request: Request, id: string) {
    const token = randomBytes(32).toString('hex');
    const previous = sessionToken(request);
    await client.query('DELETE FROM p38_sessions WHERE expires_at<=now() OR token_hash=$1',
      [previous ? hashToken(previous) : null]);
    await client.query('INSERT INTO p38_sessions VALUES ($1,$2,$3)',
      [hashToken(token), id, new Date(Date.now() + sessionLifetime)]);
    return token;
  }

  private setSessionCookie(request: Request, response: Response, token: string) {
    response.cookie(cookieName, token, {
      httpOnly: true, secure: request.secure, sameSite: 'lax', path: '/', maxAge: sessionLifetime
    });
  }

  async startSession(request: Request, response: Response, account: AccountRecord): Promise<Account> {
    const token = await this.db.transaction(async (client) => {
      const current = await client.query(
        'SELECT 1 FROM p38_users WHERE id=$1 AND role=$2 AND password_hash=$3 FOR SHARE',
        [account.id, account.role, account.password_hash]);
      if (!current.rowCount) throw new UnauthorizedException('Datele de autentificare s-au schimbat. Încearcă din nou.');
      return this.saveSession(client, request, account.id);
    });
    this.setSessionCookie(request, response, token);
    return { id: account.id, email: account.email, role: account.role, grade: account.grade,
      address: account.address, options: account.options };
  }

  async endSession(request: Request, response: Response) {
    const token = sessionToken(request);
    if (token) await this.db.query('DELETE FROM p38_sessions WHERE token_hash=$1', [hashToken(token)]);
    response.clearCookie(cookieName, { httpOnly: true, secure: request.secure, sameSite: 'lax', path: '/' });
  }

  async save(id: string, grade: string | null, address: string, options: string[]) {
    const result = await this.db.query<Account>(`
      UPDATE p38_users SET grade=$2::numeric, address=$3, options=$4 WHERE id=$1
      RETURNING id, email, role, grade::text, address, options
    `, [id, grade, address, options]);
    return result.rows[0];
  }

  async bootstrapAdmin() {
    const configuration = adminConfiguration();
    if (!configuration) return;
    const { email, password, previous, primary } = configuration;
    await this.db.transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(931038, 3)');
      await this.lockRegistration(client, email);
      const account = await this.bootstrapAccount(client, email, password, previous);
      if (!primary || (account.email === email && await verifyPassword(password, account.password_hash))) return;
      const collision = await client.query('SELECT 1 FROM p38_users WHERE email=$1 AND id<>$2', [email, account.id]);
      if (collision.rowCount) throw new Error('P38 admin bootstrap address is already in use.');
      await client.query('UPDATE p38_users SET email=$2, password_hash=$3 WHERE id=$1',
        [account.id, email, await passwordHash(password)]);
      await client.query('DELETE FROM p38_admin_invitations WHERE email=$1', [email]);
      await client.query('DELETE FROM p38_password_resets WHERE user_id=$1', [account.id]);
      await client.query('DELETE FROM p38_sessions WHERE user_id=$1', [account.id]);
    });
  }

  private async bootstrapAccount(client: PoolClient, email: string, password: string, previous?: string) {
    type BootstrapAccount = Pick<AccountRecord, 'id' | 'email' | 'role' | 'password_hash'>;
    const { rows: [tracked] } = await client.query<BootstrapAccount>(`
      SELECT u.id, u.email, u.role, u.password_hash FROM p38_bootstrap_admin b
      JOIN p38_users u ON u.id=b.user_id FOR UPDATE OF u
    `);
    if (tracked) {
      if (tracked.role !== 'admin') throw new Error('P38 admin bootstrap requires the tracked account to be an administrator.');
      return tracked;
    }

    const existing = await client.query("SELECT 1 FROM p38_users WHERE role='admin' LIMIT 1");
    if (existing.rowCount && productionDeployment() && !previous) {
      throw new Error('P38 admin bootstrap requires P38_PREVIOUS_BOOTSTRAP_EMAIL for the first upgrade.');
    }
    const { rows: [candidate] } = await client.query<BootstrapAccount>(
      'SELECT id, email, role, password_hash FROM p38_users WHERE email=$1 FOR UPDATE', [previous ?? email]);
    if (candidate?.role === 'user' || (previous && !candidate)) {
      throw new Error('P38 admin bootstrap requires a verified existing administrator or an unused address.');
    }
    const account = candidate ?? (await client.query<BootstrapAccount>(`
      INSERT INTO p38_users(id,email,password_hash,role) VALUES ($1,$2,$3,'admin')
      RETURNING id, email, role, password_hash
    `, [randomUUID(), email, await passwordHash(password)])).rows[0];
    await client.query('INSERT INTO p38_bootstrap_admin(user_id) VALUES ($1)', [account.id]);
    await client.query('DELETE FROM p38_admin_invitations WHERE email=$1', [account.email]);
    return account;
  }
}
