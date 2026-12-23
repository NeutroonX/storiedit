/** The database, spoken to over its web address. Null until both settings are there, and the site works without it. */
export function database(url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY) {
  if (!url || !key) return null;
  const headers: Record<string, string> = { apikey: key, "content-type": "application/json" };
  // Older projects have a key that is a token, and expect it here too.
  if (key.startsWith("eyJ")) headers.authorization = `Bearer ${key}`;

  return async function ask(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}): Promise<{ status: number; rows: unknown[] }> {
    const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/${path}`, {
      method: init.method ?? "GET",
      headers: { ...headers, ...(init.prefer && { prefer: init.prefer }) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const text = await response.text();
    if (!response.ok && response.status !== 409) throw new Error(`The database answered ${response.status}: ${text.slice(0, 200)}`);
    return { status: response.status, rows: response.ok && text ? (JSON.parse(text) as unknown[]) : [] };
  };
}

export type Database = NonNullable<ReturnType<typeof database>>;
