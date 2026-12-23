import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clientOf } from "@/lib/server/client";
import { hashCode } from "@/lib/server/invite/code";
import { issuePass, PASS } from "@/lib/server/invite/pass";
import { checkSession, endAllSessions, isOwnerCode, issueSession, noteSignIn, readLog, sessionCookie } from "@/lib/server/owner";
import type { Store } from "@/lib/server/invite/store";

function memory(): Store {
  const files = new Map<string, { data: unknown; tag: string }>();
  return {
    read: async <T>(path: string) => (files.get(path) as { data: T; tag: string } | undefined) ?? null,
    async write(path, data, tag) {
      if (files.get(path)?.tag !== tag) return null;
      const next = crypto.randomUUID();
      files.set(path, { data: structuredClone(data), tag: next });
      return next;
    },
    remove: async (path) => void files.delete(path),
  };
}

describe("the owner's sign-in", () => {
  it("lasts half a day, and cannot be made up, changed or replaced by an invite pass", () => {
    const now = 1_000_000;
    const session = issueSession("secret", now);
    expect(checkSession("secret", session, 0, now + 60)).toBe(true);
    expect(checkSession("secret", session, 0, now + 12 * 3600)).toBe(false);
    expect(checkSession("secret", session, 0, now - 1)).toBe(false);
    expect(checkSession("secret", session, now + 1, now + 60)).toBe(false);
    const [issued, nonce, signature] = session.split(".");
    for (const fake of [undefined, "", "a.b.c", `${now + 5}.${nonce}.${signature}`, `${issued}.${nonce}`, `${session}.x`, issueSession("other", now), issuePass("secret", "master-1", now), issuePass("secret", null, now)])
      expect(checkSession("secret", fake, 0, now + 60), fake).toBe(false);
    expect(sessionCookie("x")).toMatchObject({ httpOnly: true, sameSite: "strict", path: "/api/owner" });
  });

  it("takes the first master code only", () => {
    const masters = ["AAAA-AAAA-AAAA-AAAA", "BBBB-BBBB-BBBB-BBBB"].map(hashCode);
    expect(isOwnerCode("aaaa aaaa aaaa aaaa", masters)).toBe(true);
    expect(isOwnerCode("BBBB-BBBB-BBBB-BBBB", masters)).toBe(false);
    expect(isOwnerCode("", masters)).toBe(false);
    expect(isOwnerCode("", [])).toBe(false);
  });

  it("is written down, wrong codes too, and can be ended everywhere", async () => {
    const store = memory();
    const headers = new Headers({ "user-agent": "Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0", "x-vercel-ip-city": "New%20Delhi", "x-vercel-ip-country": "IN" });
    await noteSignIn(store, true, headers);
    for (let i = 0; i < 50; i++) await noteSignIn(store, false, headers);
    const { signIns } = await readLog(store);
    expect(signIns.filter((item) => item.ok)).toMatchObject([{ device: "Firefox 146, Linux", place: "New Delhi, IN" }]);
    expect(signIns.length).toBeLessThanOrEqual(40);
    const session = issueSession("secret");
    await endAllSessions(store);
    expect(checkSession("secret", session, (await readLog(store)).validFrom)).toBe(false);
  });
});

describe("the door", () => {
  let proxy: (request: NextRequest) => Response;
  beforeEach(async () => {
    vi.stubEnv("INVITE_SECRET", "secret");
    vi.resetModules();
    ({ proxy } = await import("@/proxy"));
  });
  afterEach(() => vi.unstubAllEnvs());
  const pass = `${PASS}=${issuePass("secret", "someone")}`;
  const ask = (path: string, { method = "GET", ...headers }: Record<string, string> = {}) => proxy(new NextRequest(`https://site.test${path}`, { method, headers: { host: "site.test", ...headers } })).status;

  it("turns away what another site sends, even with a valid pass", () => {
    expect(ask("/api/owner/invites", { method: "POST", cookie: pass, origin: "https://evil.test" })).toBe(403);
    expect(ask("/api/owner/invites", { method: "POST", cookie: pass, origin: "null" })).toBe(403);
    expect(ask("/api/owner/session", { method: "DELETE", cookie: pass, "sec-fetch-site": "cross-site" })).toBe(403);
    expect(ask("/api/owner/invites", { method: "POST", cookie: pass, origin: "https://site.test", "sec-fetch-site": "same-origin" })).toBe(200);
  });

  it("gives programs looking for holes nothing to read, and leaves real pages alone", () => {
    for (const path of ["/.env", "/.git/config", "/wp-login.php", "/index.php", "/backup.sql", "/api/.env"]) expect(ask(path), path).toBe(404);
    for (const path of ["/", "/film", "/diary", "/sw.js", "/icon.svg", "/manifest.webmanifest", "/api/diary/wp_admin"]) expect(ask(path, { cookie: pass }), path).toBe(200);
  });

  it("remembers only the owner's page for after the code", () => {
    const door = (path: string) => proxy(new NextRequest(`https://site.test${path}`)).headers.get("location");
    for (const path of ["/", "/year", "/diary?x=1", "/film?id=2"]) expect(door(path)).toBe("https://site.test/invite");
    expect(door("/owner")).toBe("https://site.test/invite?to=%2Fowner");
  });

  it("keeps strangers from every owner's address, and stops guessing and oversized requests", () => {
    for (const path of ["/api/owner", "/api/owner/session", "/api/owner/invites"]) expect(ask(path, { "x-forwarded-for": "9.9.9.9" }), path).toBe(401);
    const guess = () => ask("/api/owner/session", { method: "POST", cookie: pass, "x-forwarded-for": "1.1.1.1" });
    expect(Array.from({ length: 7 }, guess)).toEqual([200, 200, 200, 200, 200, 429, 429]);
    expect(ask("/api/owner/session", { method: "DELETE", cookie: pass, "x-forwarded-for": "1.1.1.1" })).toBe(200);
    expect(ask("/api/telemetry", { method: "POST", "content-length": "5000000" })).toBe(413);
  });
});

describe("counting visitors", () => {
  it("treats one household's block of newer addresses as one", () => {
    const of = (address: string) => clientOf(new Headers({ "x-forwarded-for": address }));
    expect(of("203.0.113.7, 10.0.0.1")).toBe("203.0.113.7");
    expect(of("2001:DB8:1:2:aaaa::1")).toBe(of("2001:db8:0001:2:ffff:1:2:3"));
    expect(of("2001:db8::1")).toBe("2001:db8:0:0");
    expect(of("2001:db8:1:3::1")).not.toBe(of("2001:db8:1:2::1"));
  });
});
