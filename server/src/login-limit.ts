import type { Database } from './database';

const windowSeconds = 15 * 60;
const attemptLimit = 10;

export class LoginLimit {
  constructor(private readonly db: Database) {}

  async retryAfter(key: string, policy = { windowSeconds, attemptLimit }): Promise<number> {
    // Bound the cleanup per request and leave rows another process is already cleaning.
    await this.db.query(`
      WITH expired AS (
        SELECT key FROM p38_rate_limits WHERE expires_at <= statement_timestamp()
        ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED
      )
      DELETE FROM p38_rate_limits limits USING expired WHERE limits.key = expired.key
    `);
    const { rows: [window] } = await this.db.query<{ retry_after: number }>(`
      INSERT INTO p38_rate_limits AS limits (key, attempts, expires_at)
      VALUES ($1, 1, statement_timestamp() + make_interval(secs => $2))
      ON CONFLICT (key) DO UPDATE SET
        attempts = CASE WHEN limits.expires_at <= statement_timestamp() THEN 1
          ELSE LEAST(limits.attempts + 1, $3::int + 1) END,
        expires_at = CASE WHEN limits.expires_at <= statement_timestamp() THEN EXCLUDED.expires_at
          ELSE limits.expires_at END
      RETURNING CASE WHEN attempts > $3::int
        THEN GREATEST(1, ceil(extract(epoch FROM expires_at - statement_timestamp()))::int)
        ELSE 0 END AS retry_after
    `, [key, policy.windowSeconds, policy.attemptLimit]);
    return window.retry_after;
  }
}
