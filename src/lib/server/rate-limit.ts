const WINDOW_MS = 60_000;

/**
 * Fixed one-minute windows, held in memory. Each server instance counts on its
 * own, so this slows a runaway client down but is no substitute for a firewall.
 */
export function createLimiter(limit: number, now: () => number = Date.now) {
  let windowStart = now();
  let hits = new Map<string, number>();
  return (client: string): boolean => {
    if (now() - windowStart >= WINDOW_MS) {
      windowStart = now();
      hits = new Map();
    }
    const count = (hits.get(client) ?? 0) + 1;
    hits.set(client, count);
    return count <= limit;
  };
}
