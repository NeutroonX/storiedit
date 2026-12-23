import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

let saved: { path: string; body: Record<string, unknown> }[];
beforeEach(() => {
  saved = [];
  vi.stubEnv("SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (init.method === "GET") return Response.json([]);
    const body = JSON.parse(init.body as string);
    saved.push({ path: new URL(url).pathname.split("/").pop()!, body });
    return Response.json([body], { status: 201 });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("puts someone on the waiting list, with where they asked from, and sends nothing", async () => {
  const { POST } = await import("@/app/api/invite/join/route");
  const visit = "3f0c5f6e-6f0a-4b7e-9d3a-0a4c7c1f2b11";
  const headers = { "x-forwarded-for": "203.0.113.7", "x-vercel-ip-country": "IN", "x-vercel-ip-city": "New%20Delhi", "user-agent": "Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0" };
  const answer = await POST(new Request("https://example.com/api/invite/join", { method: "POST", headers, body: JSON.stringify({ email: "A@example.com", visit }) }));
  expect(await answer.json()).toEqual({ status: "listed" });
  expect(saved).toMatchObject([
    { path: "visits", body: { id: visit, ip: "203.0.113.7", city: "New Delhi", device: { browser: "Firefox 146", system: "Linux" } } },
    { path: "records", body: { data: { email: "a@example.com", sentAt: null, code: null, askedIn: visit } } },
  ]);
  // The address itself is only in the visit, which is erased.
  expect(JSON.stringify(saved[1])).not.toContain("203.0.113.7");
});
