import { ConflictException, ForbiddenException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Request, Response } from 'express';
import { Database } from './database';
import { LoginLimit } from './login-limit';

const derive = promisify(scrypt);
const cookieName = 'p38_session';
const sessionLifetime = 7 * 24 * 60 * 60 * 1000;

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

function sessionToken(request: Request) {
  return request.headers.cookie?.match(/(?:^|;\s*)p38_session=([\da-f]{64})(?:;|$)/)?.[1];
}

@Injectable()
export class Accounts {
  private readonly loginLimit = new LoginLimit();

  constructor(private readonly db: Database) {}

  async register(email: string, password: string) {
    const result = await this.db.query<Account>(`
      INSERT INTO p38_users(id, email, password_hash, role) VALUES ($1,$2,$3,'user')
      ON CONFLICT (email) DO NOTHING RETURNING id, email, role, grade::text, address, options
    `, [randomUUID(), email, await passwordHash(password)]);
    if (!result.rows[0]) throw new ConflictException('Adresa de e-mail este deja înregistrată.');
    return result.rows[0];
  }

  async authenticate(email: string, password: string) {
    const result = await this.db.query<AccountRecord>(`
      SELECT id, email, password_hash, role, grade::text, address, options FROM p38_users WHERE email=$1
    `, [email]);
    const account = result.rows[0];
    if (!await verifyPassword(password, account?.password_hash)) {
      throw new UnauthorizedException('E-mail sau parolă incorectă.');
    }
    return { id: account.id, email: account.email, role: account.role, grade: account.grade,
      address: account.address, options: account.options };
  }

  limitLogin(request: Request, response: Response) {
    const retryAfter = this.loginLimit.retryAfter(request.ip ?? request.socket.remoteAddress ?? '');
    if (retryAfter === 0) return;
    response.setHeader('Retry-After', String(retryAfter));
    throw new HttpException('Prea multe încercări de autentificare. Încearcă din nou mai târziu.',
      HttpStatus.TOO_MANY_REQUESTS);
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

  async startSession(request: Request, response: Response, id: string) {
    const token = randomBytes(32).toString('hex');
    const previous = sessionToken(request);
    await this.db.transaction(async (client) => {
      await client.query('DELETE FROM p38_sessions WHERE expires_at<=now() OR token_hash=$1',
        [previous ? hashToken(previous) : null]);
      await client.query('INSERT INTO p38_sessions VALUES ($1,$2,$3)',
        [hashToken(token), id, new Date(Date.now() + sessionLifetime)]);
    });
    response.cookie(cookieName, token, {
      httpOnly: true, secure: request.secure, sameSite: 'lax', path: '/', maxAge: sessionLifetime
    });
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
    const email = process.env.P38_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.P38_ADMIN_PASSWORD;
    if (!email && !password) return;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 12 || password.length > 200) {
      throw new Error('P38 admin bootstrap requires a valid email and a 12–200 character password');
    }
    await this.db.transaction(async (client) => {
      const inserted = await client.query(`
        INSERT INTO p38_users(id,email,password_hash,role) VALUES ($1,$2,$3,'admin')
        ON CONFLICT (email) DO NOTHING
      `, [randomUUID(), email, await passwordHash(password)]);
      if (!inserted.rowCount) {
        const account = await client.query<{ role: string }>('SELECT role FROM p38_users WHERE email=$1', [email]);
        if (account.rows[0]?.role !== 'admin') throw new Error('P38 admin bootstrap conflicts with an existing user');
      }
    });
  }
}
