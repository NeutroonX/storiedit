import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FEEDBACK_MAX } from "@/lib/feedback";
import { issuePass } from "@/lib/server/invite/pass";
import { issueSession } from "@/lib/server/owner";

vi.mock("server-only", () => ({}));
let cookies: Record<string, string>;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => (cookies[name] ? { value: cookies[name] } : undefined) }) }));

/** The table, as far as these routes use it. */
let records: Map<string, { data: Record<string, unknown>; tag: string }>;
let today: number;
beforeEach(() => {
  records = new Map();
  today = 0;
  cookies = {};
  vi.stubEnv("INVITE_SECRET", "secret");
  vi.stubEnv("SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (address: string, init: RequestInit) => {
    const query = new URL(address).searchParams;
    const path = query.get("path")?.replace(/^eq\./, "") ?? "";
    if (query.getAll("path").length === 2) return Response.json(Array.from({ length: today }, () => ({ path: "feedback/x.json" })));
    if (init.method === "GET") return Response.json(records.has(path) ? [records.get(path)] : []);
    if (init.method === "DELETE") return records.delete(path), new Response(null, { status: 204 });
    const body = JSON.parse(init.body as string);
    records.set(body.path ?? path, { data: body.data, tag: body.tag });
    return Response.json([body], { status: 201 });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const agent = { "user-agent": "Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0" };
const post = (body: unknown) => new Request("https://example.com/", { method: "POST", headers: agent, body: JSON.stringify(body) });
const send = async (body: unknown) => (await import("@/app/api/feedback/route")).POST(post(body));
const settle = async (body: unknown) => (await import("@/app/api/owner/feedback/route")).POST(post(body));
const bug = { kind: "bug", text: "  It broke.  ", page: "/studio" };

describe("a message", () => {
  it("is kept with the page, the browser and the invite of whoever wrote it, and no address", async () => {
    cookies["storied-pass"] = issuePass("secret", "abc123");
    expect(await (await send(bug)).json()).toEqual({ status: "sent" });
    const [[path, { data }]] = [...records];
    expect(path).toMatch(/^feedback\/\d{13}-[0-9a-f]{8}\.json$/);
    expect(data).toEqual({ kind: "bug", text: "It broke.", page: "/studio", invite: "abc123", device: { browser: "Firefox 146", system: "Linux", model: null }, at: expect.any(String), doneAt: null });
  });
  it.each([{ ...bug, text: "   " }, { ...bug, text: "x".repeat(FEEDBACK_MAX + 1) }, { ...bug, kind: "praise" }, null])("is turned away when it is not one: %#", async (body) => {
    expect((await send(body)).status).toBe(400);
    expect(records.size).toBe(0);
  });
  it("waits for tomorrow once far too many came in", async () => {
    today = 100;
    expect((await send(bug)).status).toBe(429);
    expect(records.size).toBe(0);
  });
  it("says so on a copy without a database", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    expect((await send(bug)).status).toBe(503);
  });
});

describe("the owner", () => {
  it("puts a message aside, takes it back and throws it away", async () => {
    await send(bug);
    const [path] = records.keys();
    const id = path.slice("feedback/".length, -".json".length);
    expect((await settle({ action: "done", id })).status).toBe(403);

    cookies["storied-owner"] = issueSession("secret");
    expect((await settle({ action: "done", id })).status).toBe(200);
    expect(records.get(path)?.data).toMatchObject({ text: "It broke.", doneAt: expect.any(String) });
    await settle({ action: "open", id });
    expect(records.get(path)?.data.doneAt).toBeNull();
    expect((await settle({ action: "delete", id })).status).toBe(200);
    expect(records.has(path)).toBe(false);
    expect((await settle({ action: "delete", id })).status).toBe(404);
  });
  it("cannot reach any other record this way", async () => {
    cookies["storied-owner"] = issueSession("secret");
    expect((await settle({ action: "delete", id: "../people/abc" })).status).toBe(400);
  });
});
