import { BadRequestException, ConflictException, Injectable, NotFoundException, OnModuleDestroy } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { Pool, PoolClient, QueryResultRow } from 'pg';
import { z } from 'zod';
import {
  addressKey, addressSchema, catalogSchema, offeringCreateSchema, offeringDetailsSchema,
  offeringResultsSchema, schoolEditSchema
} from './domain';
import type { Catalog, GeocodedLocation, School } from './domain';
import { createHash, randomUUID } from 'node:crypto';

const migration = `
CREATE TABLE IF NOT EXISTS p38_migrations (
  version integer PRIMARY KEY
);
CREATE TABLE IF NOT EXISTS p38_schools (
  id text PRIMARY KEY, name text NOT NULL, address text NOT NULL,
  latitude double precision, longitude double precision
);
CREATE TABLE IF NOT EXISTS p38_offerings (
  year integer NOT NULL, code text NOT NULL, school_id text NOT NULL REFERENCES p38_schools(id),
  profile text NOT NULL, name text NOT NULL, language text NOT NULL, bilingual text NOT NULL,
  track text NOT NULL, attendance text NOT NULL, dual boolean NOT NULL,
  seats integer CHECK (seats >= 0), occupied integer CHECK (occupied >= 0),
  cutoff numeric CHECK (cutoff BETWEEN 1 AND 10),
  PRIMARY KEY (year, code)
);
CREATE TABLE IF NOT EXISTS p38_mappings (
  year integer NOT NULL, code text NOT NULL, series_id text NOT NULL, comparable boolean NOT NULL,
  PRIMARY KEY (year, code), FOREIGN KEY (year, code) REFERENCES p38_offerings(year, code)
);
CREATE UNIQUE INDEX IF NOT EXISTS p38_comparable_series ON p38_mappings(year, series_id) WHERE comparable;
CREATE TABLE IF NOT EXISTS p38_imports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor uuid, origin text NOT NULL, imported_at timestamptz NOT NULL DEFAULT now(),
  years integer[] NOT NULL, sources jsonb NOT NULL, warnings jsonb NOT NULL, records integer NOT NULL
);
CREATE TABLE IF NOT EXISTS p38_users (
  id uuid PRIMARY KEY, email text UNIQUE NOT NULL, password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'admin')),
  grade numeric CHECK (grade BETWEEN 1 AND 10), address text NOT NULL DEFAULT '',
  options text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS p38_sessions (
  token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES p38_users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS p38_session_expiry ON p38_sessions(expires_at);
CREATE TABLE IF NOT EXISTS p38_mapping_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  changed_at timestamptz NOT NULL DEFAULT now(), actor uuid REFERENCES p38_users(id),
  year integer NOT NULL, code text NOT NULL, previous_series text NOT NULL,
  previous_comparable boolean NOT NULL, next_series text NOT NULL, next_comparable boolean NOT NULL
);
CREATE TABLE IF NOT EXISTS p38_address_cache (
  key text PRIMARY KEY, latitude double precision NOT NULL, longitude double precision NOT NULL,
  precision text NOT NULL CHECK (precision IN ('address', 'street', 'locality'))
);
`;

const catalogLock = 'SELECT pg_advisory_xact_lock(931038, 1)';
const geocodeCacheLock = 'SELECT pg_advisory_xact_lock(931038, 2)';
const geocodeCacheCapacity = 10_000;
const invitationMigration = `
CREATE TABLE p38_admin_invitations (
  token_hash text PRIMARY KEY,
  email text NOT NULL,
  expires_at timestamptz NOT NULL
);
`;

const adminMigration = `
CREATE TABLE p38_admission_years (year integer PRIMARY KEY CHECK (year BETWEEN 2000 AND 2100));
INSERT INTO p38_admission_years(year) SELECT DISTINCT year FROM p38_offerings;
ALTER TABLE p38_offerings ADD CONSTRAINT p38_offering_admission_year
  FOREIGN KEY (year) REFERENCES p38_admission_years(year);
ALTER TABLE p38_schools ADD COLUMN manually_edited boolean NOT NULL DEFAULT false,
  ADD COLUMN address_key text NOT NULL DEFAULT '';
CREATE INDEX p38_school_address ON p38_schools(address_key);
DELETE FROM p38_address_cache;
`;
const offeringInput = `
  SELECT year, code, "schoolId" AS school_id, profile, name, language, bilingual,
    track, attendance, dual, seats, occupied, cutoff::numeric AS cutoff
  FROM jsonb_to_recordset($1::jsonb) AS a(
    year integer, code text, "schoolId" text, profile text, name text, language text, bilingual text,
    track text, attendance text, dual boolean, seats integer, occupied integer, cutoff text
  )
`;
const mappingConflict = 'Există deja o specializare comparabilă în seria și anul alese.';

function parseCatalog(input: unknown) {
  const parsed = catalogSchema.safeParse(input);
  if (!parsed.success) throw new BadRequestException(parsed.error.issues.slice(0, 20).map(
    (issue) => `${issue.path.join('.')}: ${issue.message}`
  ));
  return parsed.data;
}

@Injectable()
export class Database implements OnModuleDestroy {
  private readonly pool: Pool;
  private readonly addresses = new Map<string, GeocodedLocation>();
  private localities: string[] = [];
  private addressVersion = '';

  constructor() {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
    this.pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
    this.pool.on('error', () => console.error('PostgreSQL connection interrupted'));
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  async query<T extends QueryResultRow = QueryResultRow>(sql: string, values: unknown[] = []) {
    return this.pool.query<T>(sql, values);
  }

  async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  private async editCatalog<T>(work: (client: PoolClient) => Promise<T>, conflict?: string): Promise<T> {
    try {
      return await this.transaction(async (client) => {
        await client.query(catalogLock);
        return work(client);
      });
    } catch (error) {
      if (conflict && (error as { code?: string }).code === '23505') throw new ConflictException(conflict);
      throw error;
    }
  }

  async initialize() {
    const [bundled, addressData] = await Promise.all([
      this.readJson('data/catalog.json'), this.readJson('data/addresses.json')
    ]);
    const catalog = catalogSchema.safeParse(bundled);
    if (!catalog.success) throw new Error('Bundled catalog is invalid: ' + catalog.error.issues[0]?.message);
    const addresses = z.array(addressSchema).parse(addressData);
    for (const { address, latitude, longitude, precision = 'address' } of addresses) {
      this.addresses.set(addressKey(address), { latitude, longitude, precision });
    }
    this.addressVersion = createHash('sha256').update('p38-address-v2:').update(JSON.stringify(addresses)).digest('hex');
    this.localities = [...this.addresses].filter(([, location]) => location.precision === 'locality')
      .map(([key]) => key).sort((a, b) => b.length - a.length);
    await this.transaction(async (client) => {
      await client.query(catalogLock);
      await client.query('CREATE TABLE IF NOT EXISTS p38_migrations (version integer PRIMARY KEY)');
      const applied = await client.query('SELECT 1 FROM p38_migrations WHERE version=1');
      if (!applied.rowCount) {
        await client.query(migration);
        await client.query('INSERT INTO p38_migrations(version) VALUES (1)');
      }
      const adminApplied = await client.query('SELECT 1 FROM p38_migrations WHERE version=2');
      if (!adminApplied.rowCount) {
        await client.query(adminMigration);
        const schools = await client.query<Pick<School, 'id' | 'address'>>('SELECT id, address FROM p38_schools');
        await client.query(`
          UPDATE p38_schools s SET address_key=a.key
          FROM jsonb_to_recordset($1::jsonb) AS a(id text, key text) WHERE s.id=a.id
        `, [JSON.stringify(schools.rows.map(({ id, address }) => ({ id, key: addressKey(address) })))]);
        await client.query('INSERT INTO p38_migrations(version) VALUES (2)');
      }
      const invitationsApplied = await client.query('SELECT 1 FROM p38_migrations WHERE version=3');
      if (!invitationsApplied.rowCount) {
        await client.query(invitationMigration);
        await client.query('INSERT INTO p38_migrations(version) VALUES (3)');
      }
      const passwordResetsApplied = await client.query('SELECT 1 FROM p38_migrations WHERE version=4');
      if (!passwordResetsApplied.rowCount) {
        await client.query(`
          CREATE TABLE p38_password_resets (
            user_id uuid PRIMARY KEY REFERENCES p38_users(id) ON DELETE CASCADE,
            token_hash text NOT NULL,
            expires_at timestamptz NOT NULL
          );
          CREATE INDEX p38_session_user ON p38_sessions(user_id);
          INSERT INTO p38_migrations(version) VALUES (4);
        `);
      }
      const rateLimitsApplied = await client.query('SELECT 1 FROM p38_migrations WHERE version=5');
      if (!rateLimitsApplied.rowCount) {
        await client.query(`
          CREATE TABLE p38_rate_limits (
            key text PRIMARY KEY, attempts integer NOT NULL CHECK (attempts > 0),
            expires_at timestamptz NOT NULL
          );
          CREATE INDEX p38_rate_limit_expiry ON p38_rate_limits(expires_at);
          CREATE INDEX p38_admin_invitation_email_expiry ON p38_admin_invitations(email, expires_at);
          INSERT INTO p38_migrations(version) VALUES (5);
        `);
      }
      const remediationApplied = await client.query('SELECT 1 FROM p38_migrations WHERE version=6');
      if (!remediationApplied.rowCount) {
        await client.query(`
          CREATE TABLE p38_bootstrap_admin (
            singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
            user_id uuid NOT NULL REFERENCES p38_users(id)
          );
          DELETE FROM p38_address_cache;
          ALTER TABLE p38_address_cache ADD COLUMN expires_at timestamptz NOT NULL;
          CREATE INDEX p38_address_cache_expiry ON p38_address_cache(expires_at, key);
          INSERT INTO p38_migrations(version) VALUES (6);
        `);
      }
      const seeded = await client.query("SELECT 1 FROM p38_imports WHERE origin='bundled' LIMIT 1");
      if (!seeded.rowCount) await this.writeCatalog(client, catalog.data, null);
    });
  }

  private async readJson(path: string): Promise<unknown> {
    return JSON.parse(await readFile(path, 'utf8'));
  }

  private async writeCatalog(client: PoolClient, catalog: Catalog, actor: string | null) {
    await client.query(`
      INSERT INTO p38_admission_years(year) SELECT unnest($1::integer[]) ON CONFLICT DO NOTHING
    `, [catalog.years]);
    await client.query(`
      INSERT INTO p38_schools(id, name, address, latitude, longitude, address_key)
      SELECT id, name, address, latitude, longitude, key
      FROM jsonb_to_recordset($1::jsonb) AS a(id text, name text, address text, latitude float8, longitude float8, key text)
      ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, address=EXCLUDED.address,
        latitude=EXCLUDED.latitude, longitude=EXCLUDED.longitude, address_key=EXCLUDED.address_key
      WHERE NOT p38_schools.manually_edited
    `, [JSON.stringify(catalog.schools.map(school => ({ ...school, key: addressKey(school.address) })))]);
    await client.query(`
      INSERT INTO p38_offerings(year, code, school_id, profile, name, language, bilingual,
        track, attendance, dual, seats, occupied, cutoff)
      ${offeringInput}
      ON CONFLICT (year, code) DO UPDATE SET school_id=EXCLUDED.school_id, profile=EXCLUDED.profile,
        name=EXCLUDED.name, language=EXCLUDED.language, bilingual=EXCLUDED.bilingual, track=EXCLUDED.track,
        attendance=EXCLUDED.attendance, dual=EXCLUDED.dual, seats=EXCLUDED.seats,
        occupied=EXCLUDED.occupied, cutoff=EXCLUDED.cutoff
    `, [JSON.stringify(catalog.offerings)]);
    await client.query(`
      INSERT INTO p38_mappings(year, code, series_id, comparable)
      SELECT a.year, a.code, a."seriesId", a.comparable
      FROM jsonb_to_recordset($1::jsonb) AS a(year integer, code text, "seriesId" text, comparable boolean)
      WHERE NOT EXISTS (SELECT 1 FROM p38_mappings m WHERE m.year=a.year AND m.code=a.code)
    `, [JSON.stringify(catalog.offerings)]);
    await client.query(`
      INSERT INTO p38_imports(actor, origin, years, sources, warnings, records)
      VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6)
    `, [actor, actor === null ? 'bundled' : 'admin', catalog.years, JSON.stringify(catalog.sources),
      JSON.stringify(catalog.warnings), catalog.offerings.length]);
  }

  async catalog(admin = false): Promise<Catalog> {
    const result = await this.query<{ catalog: Catalog }>(`
      SELECT jsonb_build_object(
        'schools', COALESCE((SELECT jsonb_agg(s ORDER BY name) FROM (
          SELECT id, name, address, latitude, longitude FROM p38_schools
        ) s), '[]'::jsonb),
        'offerings', COALESCE((SELECT jsonb_agg(o ORDER BY year DESC, name, code) FROM (
          SELECT year, code, school_id AS "schoolId", series_id AS "seriesId", profile, name,
            language, bilingual, track, attendance, dual, seats, occupied, cutoff::text, comparable
            FROM p38_offerings JOIN p38_mappings USING(year, code)
        ) o), '[]'::jsonb),
        'years', COALESCE((SELECT jsonb_agg(y.year ORDER BY y.year) FROM p38_admission_years y
          WHERE $1::boolean OR EXISTS (SELECT 1 FROM p38_offerings o WHERE o.year=y.year)), '[]'::jsonb),
        'sources', COALESCE((SELECT jsonb_agg(DISTINCT source) FROM p38_imports, jsonb_array_elements(sources) source), '[]'::jsonb),
        'warnings', '[]'::jsonb
      ) AS catalog
    `, [admin]);
    return result.rows[0].catalog;
  }

  async geocode(address: string): Promise<GeocodedLocation | null> {
    const normalized = addressKey(address);
    if (!normalized) return null;
    const city = this.localities.find((locality) =>
      normalized.endsWith(' ' + locality) || normalized.startsWith(locality + ' ')
    );
    const reordered = city && !this.addresses.has(normalized) && normalized.startsWith(city + ' ')
      ? normalized.slice(city.length + 1) + ' ' + city : normalized;
    const school = await this.query<{ latitude: number; longitude: number }>(`
      SELECT latitude, longitude FROM p38_schools
      WHERE address_key IN ($1,$2) AND latitude IS NOT NULL AND longitude IS NOT NULL
      ORDER BY (address_key=$1) DESC, name, id LIMIT 1
    `, [normalized, reordered]);
    const exactSchool = school.rows[0];
    const key = createHash('sha256').update(JSON.stringify([this.addressVersion, normalized, exactSchool])).digest('hex');
    const activeCacheEntry = `
      SELECT latitude, longitude, precision FROM p38_address_cache WHERE key=$1 AND expires_at>clock_timestamp()
    `;
    const cached = await this.query<GeocodedLocation>(activeCacheEntry, [key]);
    if (cached.rows[0]) return cached.rows[0];
    const location: GeocodedLocation | null = exactSchool ? { ...exactSchool, precision: 'address' } :
      this.addresses.get(normalized) ?? (city ? this.locationWithin(normalized, city) : null);
    if (!location) return null;
    return this.transaction(async client => {
      await client.query(geocodeCacheLock);
      const current = await client.query<GeocodedLocation>(activeCacheEntry, [key]);
      if (current.rows[0]) return current.rows[0];
      await client.query('DELETE FROM p38_address_cache WHERE expires_at<=clock_timestamp()');
      await client.query(`
        DELETE FROM p38_address_cache WHERE key IN (
          SELECT key FROM p38_address_cache ORDER BY expires_at, key
          LIMIT (SELECT greatest(count(*) - $1 + 1, 0) FROM p38_address_cache)
        )
      `, [geocodeCacheCapacity]);
      await client.query(`
        INSERT INTO p38_address_cache (key, latitude, longitude, precision, expires_at)
        VALUES ($1,$2,$3,$4,clock_timestamp() + interval '24 hours')
      `, [key, location.latitude, location.longitude, location.precision]);
      return location;
    });
  }

  private locationWithin(address: string, city: string): GeocodedLocation | null {
    const streetAndNumber = address.startsWith(city + ' ')
      ? address.slice(city.length + 1) : address.slice(0, -city.length - 1);
    const street = streetAndNumber.replace(/\s+\d+[a-z]?(?:\s+bis)?$/, '');
    return this.addresses.get(`${streetAndNumber} ${city}`) ?? this.addresses.get(`${street} ${city}`)
      ?? this.addresses.get(city) ?? null;
  }

  async addAdmissionYear(year: number) {
    await this.editCatalog(client => client.query('INSERT INTO p38_admission_years(year) VALUES ($1)', [year]),
      'Anul există deja în catalog.');
    return { year };
  }

  async saveSchool(school: z.infer<typeof schoolEditSchema>, id?: string): Promise<School> {
    const values = [id ?? randomUUID(), school.name, school.address, school.latitude, school.longitude, addressKey(school.address)];
    return this.editCatalog(async (client) => {
      const statement = id === undefined ? `
        INSERT INTO p38_schools(id, name, address, latitude, longitude, address_key, manually_edited)
        VALUES ($1,$2,$3,$4,$5,$6,true)
      ` : `
        UPDATE p38_schools SET name=$2, address=$3, latitude=$4, longitude=$5, address_key=$6, manually_edited=true
        WHERE id=$1
      `;
      const result = await client.query<School>(statement + ' RETURNING id, name, address, latitude, longitude', values);
      if (!result.rows[0]) throw new NotFoundException('Liceul nu există.');
      return result.rows[0];
    });
  }

  async addOffering(offering: z.infer<typeof offeringCreateSchema>) {
    const { year, code, schoolId, name, language, seriesId, comparable } = offering;
    await this.editCatalog(async (client) => {
      const inserted = await client.query(`
        INSERT INTO p38_offerings(year, code, school_id, profile, name, language, bilingual, track, attendance, dual)
        SELECT $1,$2,$3,'',$4,$5,'','','',false
        WHERE EXISTS (SELECT 1 FROM p38_admission_years WHERE year=$1)
          AND EXISTS (SELECT 1 FROM p38_schools WHERE id=$3)
      `, [year, code, schoolId, name, language]);
      if (!inserted.rowCount) throw new NotFoundException('Anul sau liceul nu există.');
      await client.query('INSERT INTO p38_mappings(year, code, series_id, comparable) VALUES ($1,$2,$3,$4)',
        [year, code, seriesId, comparable]);
    }, 'Codul sau seria comparabilă există deja pentru anul ales.');
    return { year, code };
  }

  async updateResults(year: number, code: string, results: z.infer<typeof offeringResultsSchema>) {
    await this.editCatalog(async (client) => {
      const result = await client.query('UPDATE p38_offerings SET cutoff=$3::numeric, seats=$4 WHERE year=$1 AND code=$2',
        [year, code, results.cutoff, results.seats]);
      if (!result.rowCount) throw new NotFoundException('Specializare inexistentă pentru anul ales.');
    });
    return { updated: true };
  }

  async updateOffering(year: number, code: string, details: z.infer<typeof offeringDetailsSchema>, actor: string) {
    await this.editCatalog(async (client) => {
      await this.writeMapping(client, year, code, details.seriesId, details.comparable, actor);
      await client.query('UPDATE p38_offerings SET name=$3, language=$4 WHERE year=$1 AND code=$2',
        [year, code, details.name, details.language]);
    }, mappingConflict);
    return { updated: true };
  }

  async previewImport(input: unknown) {
    const data = parseCatalog(input);
    const result = await this.query<{ added: number; updated: number; unchanged: number }>(`
      WITH incoming AS (${offeringInput}), comparison AS (
        SELECT o.year IS NULL AS added,
          ROW(i.school_id, i.profile, i.name, i.language, i.bilingual, i.track, i.attendance,
              i.dual, i.seats, i.occupied, i.cutoff) IS DISTINCT FROM
          ROW(o.school_id, o.profile, o.name, o.language, o.bilingual, o.track, o.attendance,
              o.dual, o.seats, o.occupied, o.cutoff) AS changed
        FROM incoming i LEFT JOIN p38_offerings o USING (year, code)
      )
      SELECT count(*) FILTER (WHERE added)::integer AS added,
        count(*) FILTER (WHERE NOT added AND changed)::integer AS updated,
        count(*) FILTER (WHERE NOT added AND NOT changed)::integer AS unchanged
      FROM comparison
    `, [JSON.stringify(data.offerings)]);
    return { ...result.rows[0], records: data.offerings.length, warnings: data.warnings };
  }

  async importCatalog(input: unknown, actor: string) {
    const catalog = parseCatalog(input);
    await this.editCatalog(async (client) => {
      await this.writeCatalog(client, catalog, actor);
      await client.query('DELETE FROM p38_address_cache');
    }, 'Importul are mapări care intră în conflict cu istoricul existent.');
    return { records: catalog.offerings.length, warnings: catalog.warnings };
  }

  async updateMapping(year: number, code: string, seriesId: string, comparable: boolean, actor: string) {
    await this.editCatalog(client => this.writeMapping(client, year, code, seriesId, comparable, actor), mappingConflict);
    return { updated: true };
  }

  private async writeMapping(client: PoolClient, year: number, code: string, seriesId: string, comparable: boolean, actor: string) {
    const existing = await client.query<{ series_id: string; comparable: boolean }>(
      'SELECT series_id, comparable FROM p38_mappings WHERE year=$1 AND code=$2', [year, code]
    );
    const current = existing.rows[0];
    if (!current) throw new NotFoundException('Specializare inexistentă pentru anul ales.');
    if (current.series_id === seriesId && current.comparable === comparable) return;
    await client.query('UPDATE p38_mappings SET series_id=$3, comparable=$4 WHERE year=$1 AND code=$2',
      [year, code, seriesId, comparable]);
    await client.query(`
      INSERT INTO p38_mapping_history(actor, year, code, previous_series, previous_comparable,
        next_series, next_comparable) VALUES ($1,$2,$3,$4,$5,$6,$7)
    `, [actor, year, code, current.series_id, current.comparable, seriesId, comparable]);
  }

  async adminHistory() {
    const [imports, mappings] = await Promise.all([
      this.query('SELECT id, origin, imported_at, years, sources, warnings, records FROM p38_imports ORDER BY id DESC LIMIT 50'),
      this.query(`SELECT changed_at, year, code, previous_series, previous_comparable, next_series, next_comparable
        FROM p38_mapping_history ORDER BY id DESC LIMIT 100`)
    ]);
    return { imports: imports.rows, mappings: mappings.rows };
  }
}
