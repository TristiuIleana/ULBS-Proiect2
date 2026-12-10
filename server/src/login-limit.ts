const windowMs = 15 * 60 * 1000;
const attemptLimit = 10;
const maxClients = 10_000;

export class LoginLimit {
  private readonly clients = new Map<string, { attempts: number; expiresAt: number }>();

  retryAfter(client: string, now = performance.now()): number {
    // Insertion order is expiration order because all windows have the same duration.
    for (const [key, window] of this.clients) {
      if (window.expiresAt > now) break;
      this.clients.delete(key);
    }

    const window = this.clients.get(client);
    if (window) {
      if (window.attempts >= attemptLimit) {
        return Math.ceil((window.expiresAt - now) / 1000);
      }
      window.attempts++;
      return 0;
    }

    if (this.clients.size >= maxClients) return windowMs / 1000;
    this.clients.set(client, { attempts: 1, expiresAt: now + windowMs });
    return 0;
  }
}
