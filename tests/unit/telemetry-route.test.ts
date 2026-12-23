import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

const place = { "x-forwarded-for": "203.0.113.7, 10.0.0.1", "x-vercel-ip-country": "IN", "x-vercel-ip-country-region": "TG", "x-vercel-ip-city": "New%20Delhi" };
const body = JSON.stringify({ visit: "3f0c5f6e-6f0a-4b7e-9d3a-0a4c7c1f2b11", device: { browser: "Firefox 146" }, events: [{ kind: "diary", name: "someone", page: "/", ago: 0 }] });

let saved: Record<string, unknown>[];
let newest: number;
beforeEach(() => {
  vi.resetModules();
  newest = 100;
  saved = [];
  vi.stubEnv("SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (init.method === "GET") return Response.json([{ id: url.includes("order=id.desc") ? newest : 1 }]);
    saved.push(JSON.parse(init.body as string));
    return new Response(null, { status: 201 });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const send = async (headers: Record<string, string>) => {
  const { POST } = await import("@/app/api/telemetry/route");
  return POST(new Request("https://example.com/api/telemetry", { method: "POST", body, headers }));
};

it("saves where a visit came from, and what was opened", async () => {
  expect(await (await send(place)).json()).toEqual({ on: true });
  expect(saved[0]).toMatchObject({ ip: "203.0.113.7", country: "IN", region: "TG", city: "New Delhi", device: { browser: "Firefox 146" } });
  expect(saved[1]).toMatchObject([{ kind: "diary", name: "someone" }]);
});

it("stops writing for the day once somebody has sent far too much", async () => {
  newest = 40_000;
  expect((await send(place)).status).toBe(200);
  expect(saved).toEqual([]);
});
