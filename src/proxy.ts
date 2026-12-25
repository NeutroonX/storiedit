import { NextResponse, type NextRequest } from "next/server";
import { checkPass, gateSecret, issuePass, PASS, passCookie } from "@/lib/server/invite/pass";
import { clientOf } from "@/lib/server/client";
import { createLimiter } from "@/lib/server/rate-limit";

interface Limits {
  /** People with an invite. */
  member: ReturnType<typeof createLimiter>;
  /** Everyone else, who only needs what the invite page and a shared card show. */
  stranger: ReturnType<typeof createLimiter>;
}

const limits = (member: number, stranger = member): Limits => ({ member: createLimiter(member), stranger: createLimiter(stranger) });

// A full year of films is looked up in one go, so the data limit leaves room for that.
const DATA = limits(600, 60);
const LIMITS: Record<string, Limits> = {
  "/api/img": limits(2000, 400),
  "/api/og": limits(60, 30),
  "/api/invite/join": limits(3),
  "/api/invite/redeem": limits(10),
  "/api/telemetry": limits(40, 15),
  "/api/feedback": limits(5),
  "/api/owner/session": limits(5),
};

const MAX_BODY = 110_000;

/** Another site cannot make a visitor's browser do anything here. Browsers always say where a request comes from. */
function isForeign(request: NextRequest): boolean {
  if (request.method === "GET" || request.method === "HEAD") return false;
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  if (site && site !== "same-origin") return true;
  return !!origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get("host"));
}

/** Addresses this site never had. Only programs looking for a way in ask for them, and they get no page to read. */
const PROBE = /^\/(\.(?!well-known)|wp-|wordpress|xmlrpc|phpmyadmin|cgi-bin|vendor\/|administrator)|\.(php\d?|aspx?|jsp|cgi|sql|bak|env|ini|ya?ml)$/i;

const refuse = (error: string, status: number, headers: Record<string, string> = {}) => Response.json({ error }, { status, headers: { "cache-control": "no-store", ...headers } });

/** What a visitor without an invite can reach: the way in, cards sent by friends, and the files that they and search engines need. */
const OPEN = new Set([
  "/invite",
  "/api/invite/join",
  "/api/invite/redeem",
  "/s",
  "/privacy",
  "/api/telemetry",
  "/api/img",
  "/api/og",
  "/sw.js",
  "/manifest.webmanifest",
  "/icon.svg",
  "/apple-icon.png",
  "/icon-192.png",
  "/icon-512.png",
  "/favicon.ico",
  "/robots.txt",
  "/sitemap.xml",
  "/invite/opengraph-image.png",
]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PROBE.test(pathname)) return new Response(null, { status: 404 });
  const secret = gateSecret();
  const { state, who } = secret ? checkPass(secret, request.cookies.get(PASS)?.value) : { state: "good", who: null };
  if (pathname.startsWith("/api/")) {
    // Signing out is never held up by wrong codes typed before it.
    const allow = ((request.method !== "DELETE" && LIMITS[pathname]) || DATA)[state === "none" ? "stranger" : "member"];
    if (!allow(clientOf(request.headers))) return refuse("Too many requests. Wait a minute and try again.", 429, { "retry-after": "60" });
    if (isForeign(request)) return refuse("That request came from another site.", 403);
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return refuse("That is too much at once.", 413);
  }

  if (state === "none" && !OPEN.has(pathname)) {
    if (pathname.startsWith("/api/")) return refuse("Enter your invite code to go on.", 401);
    const door = new URL("/invite", request.url);
    if (pathname === "/owner") door.searchParams.set("to", pathname);
    return NextResponse.redirect(door);
  }

  const response = state !== "none" && pathname === "/invite" ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  if (secret && state === "renew") response.cookies.set(passCookie(issuePass(secret, who)));
  return response;
}

export const config = { matcher: "/((?!_next/static|_next/image).*)" };
