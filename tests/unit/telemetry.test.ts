import { afterEach, describe, expect, it, vi } from "vitest";
import { toCsv } from "@/lib/csv";
import { inviteEmail } from "@/lib/server/invite/email";
import { join, redeem } from "@/lib/server/invite/invites";
import { tableStore } from "@/lib/server/invite/store";
import { database } from "@/lib/server/supabase";
import { readAgent } from "@/lib/telemetry/device";
import { Batch, scrub } from "@/lib/telemetry/events";

describe("error text", () => {
  it("loses emails, keys and what follows an address before it is sent", () => {
    const said = scrub("Failed https://api.themoviedb.org/3/movie/1?api_key=abc for me@example.com with eyJhbGciOiJIUzI1NiJ9eyJhdWQiOiIx.c2lnbmF0dXJl12 at /invite#ABCD-EFGH-JKMN");
    expect(said).toBe("Failed https://api.themoviedb.org/3/movie/1 for [email] with [key] at /invite");
    expect(scrub("TypeError: Cannot read properties of undefined (reading 'poster')")).toBe("TypeError: Cannot read properties of undefined (reading 'poster')");
  });
});

describe("a batch of notes", () => {
  const visit = "3f0c5f6e-6f0a-4b7e-9d3a-0a4c7c1f2b11";
  const event = { kind: "page", name: "/", page: "/", ago: 5 };
  it("is turned away when it is not what the site sends", () => {
    expect(Batch.safeParse({ visit, device: { browser: "Chrome 140", touch: true }, events: [event] }).success).toBe(true);
    for (const bad of [{ visit: "1", device: {}, events: [event] }, { visit, device: {}, events: [] }, { visit, device: { a: { b: 1 } }, events: [event] }, { visit, device: {}, events: [{ ...event, kind: "other" }] }, { visit, device: {}, events: [{ ...event, name: "x".repeat(301) }] }])
      expect(Batch.safeParse(bad).success).toBe(false);
  });
});

describe("devices", () => {
  it("are named from what each browser says", () => {
    const chrome = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
    expect(readAgent(chrome, { model: "Pixel 9", platformVersion: "16.0.0" })).toEqual({ browser: "Chrome 140", system: "Android 16", model: "Pixel 9" });
    expect(readAgent(chrome)).toEqual({ browser: "Chrome 140", system: "Android 10", model: null });
    expect(readAgent("Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36")).toEqual({ browser: "Samsung Internet 27", system: "Android 14", model: "SM-S918B" });
    expect(readAgent("Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0")).toEqual({ browser: "Firefox 146", system: "Android 15", model: null });
    expect(readAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1")).toEqual({ browser: "Safari 18", system: "iOS 18.6", model: "iPhone" });
    expect(readAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0", { platformVersion: "15.0.0" })).toMatchObject({ browser: "Edge 140", system: "Windows 11" });
  });
});

describe("the invite email", () => {
  it("carries the code and a link that fills it in, in both versions", () => {
    const { text, html } = inviteEmail("ABCD-EFGH-JKMN", "https://example.com", new Date("2026-12-23"));
    for (const body of [text, html]) {
      expect(body).toContain("https://example.com/invite#ABCD-EFGH-JKMN");
      expect(body).toContain("https://example.com/privacy");
    }
    expect(html).toContain("Dec 23, 2026");
  });
});

describe("the list as a spreadsheet", () => {
  it("cannot smuggle in a formula", () => {
    expect(toCsv([["=1+1", 'say "hi"', null]])).toBe(`"'=1+1","say ""hi""",""`);
  });
});

/** Answers the few requests the store makes the way the database's web interface does. */
function fakeRest() {
  const table = new Map<string, { data: unknown; tag: string }>();
  return vi.fn(async (address: string, init: RequestInit) => {
    const url = new URL(address);
    const eq = (name: string) => url.searchParams.get(name)?.replace(/^eq\./, "");
    const row = table.get(eq("path") ?? "");
    const reply = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });
    if (init.method === "GET") return reply(200, row ? [row] : []);
    if (init.method === "DELETE") return table.delete(eq("path")!), reply(204);
    const body = JSON.parse(init.body as string);
    if (init.method === "POST") {
      if (table.has(body.path)) return reply(409, { code: "23505" });
      table.set(body.path, { data: body.data, tag: body.tag });
      return reply(201, [body]);
    }
    if (row?.tag !== eq("tag")) return reply(200, []);
    table.set(eq("path")!, body);
    return reply(200, [body]);
  });
}

describe("the database", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is not used until both settings are there", () => {
    expect(database("https://x.supabase.co", "")).toBeNull();
    expect(database("", "key")).toBeNull();
  });

  it("lets one of many through with the same code", async () => {
    const rest = fakeRest();
    vi.stubGlobal("fetch", rest);
    const store = tableStore(database("https://x.supabase.co/", "sb_secret_test")!);
    const codes: string[] = [];
    const send = async (_: string, code: string) => void codes.push(code);
    await Promise.all([join(store, "a@example.com", send), join(store, "a@example.com", send)]);
    expect(codes).toHaveLength(1);
    const answers = await Promise.all(Array.from({ length: 6 }, () => redeem(store, codes[0], [])));
    expect(answers.filter(({ status }) => status === "in")).toHaveLength(1);
    expect(rest.mock.calls[0][0]).toMatch(/^https:\/\/x\.supabase\.co\/rest\/v1\/records\?/);
    expect(rest.mock.calls[0][1].headers).toMatchObject({ apikey: "sb_secret_test" });
    expect(rest.mock.calls[0][1].headers).not.toHaveProperty("authorization");
  });
});
