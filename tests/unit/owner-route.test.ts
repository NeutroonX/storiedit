import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { issueSession } from "@/lib/server/owner";

vi.mock("server-only", () => ({}));
let session: string;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: session }) }) }));

const ID = "c".repeat(64);
const START = new Date("2026-12-01T12:00:00Z");
let asked: string[];
let validFrom: number;
let person: Record<string, unknown>;
let broken: boolean;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ now: START, toFake: ["Date"] });
  asked = [];
  validFrom = 0;
  broken = false;
  person = { email: "a@example.com", joinedAt: START.toISOString(), sentAt: null, code: null, waitingSince: START.toISOString() };
  session = issueSession("secret");
  vi.stubEnv("INVITE_SECRET", "secret");
  vi.stubEnv("SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (url: string) => {
    const path = decodeURIComponent(url.split("/rest/v1/")[1]);
    asked.push(path);
    if (path.includes("owner/log.json")) return Response.json([{ data: { validFrom, signIns: [{ at: "now", ok: true, device: "Firefox", place: null }] }, tag: "1" }]);
    if (path.includes("like.people/")) return Response.json([{ path: `people/${ID}.json`, data: person }]);
    if (path.includes("like.feedback/")) return Response.json([{ path: "feedback/1798200000000-0a1b2c3d.json", data: { kind: "bug", text: "It broke." } }]);
    if (path === "week_totals") return broken ? new Response("down", { status: 500 }) : Response.json([{ visits: 7, people: 2, errors: 1 }]);
    return Response.json([]);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const open = async () => (await import("@/app/api/owner/route")).GET();
const times = (part: string) => asked.filter((path) => path.includes(part)).length;

it("shows a decision at once, without counting every visit again", async () => {
  expect(await (await open()).json()).toMatchObject({ connected: true, totals: { visits: 7 }, people: [{ id: ID, status: "waiting" }], messages: [{ id: "1798200000000-0a1b2c3d", text: "It broke." }], signIns: [{ device: "Firefox" }] });
  expect(times("owner/log.json")).toBe(1);
  expect(asked).toHaveLength(12);

  asked = [];
  person = { ...person, waitingSince: null, declinedAt: START.toISOString() };
  expect(await (await open()).json()).toMatchObject({ totals: { visits: 7 }, people: [{ id: ID, status: "declined" }] });
  expect(asked).toHaveLength(5);

  vi.setSystemTime(START.getTime() + 21_000);
  await open();
  expect(times("week_totals")).toBe(1);
});

it("stays shut after signing out everywhere, even with an answer at hand", async () => {
  expect((await open()).status).toBe(200);
  validFrom = START.getTime() / 1000 + 1;
  expect((await open()).status).toBe(403);
});

it("does not keep a failure", async () => {
  broken = true;
  expect((await open()).status).toBe(502);
  broken = false;
  expect((await open()).status).toBe(200);
});
