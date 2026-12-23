import "server-only";

export class UpstreamError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 8000;

export async function fetchUpstream(url: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    // 504 when it ran out of time, 502 when the connection failed.
    const late = error instanceof DOMException && error.name === "TimeoutError";
    throw new UpstreamError(late ? 504 : 502, "The film service took too long to answer.");
  }
  if (!res.ok) throw new UpstreamError(res.status, `Upstream answered ${res.status}`);
  return res;
}

export function errorResponse(message: string, status: number): Response {
  return Response.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}
