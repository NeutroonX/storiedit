import { NextResponse, type NextRequest } from "next/server";
import { checkPass, gateSecret, issuePass, PASS, passCookie } from "@/lib/server/invite/pass";
import { createLimiter } from "@/lib/server/rate-limit";

// A full year of films is looked up in one go, so the data limit leaves room for that.
const allowData = createLimiter(600);
const allowArt = createLimiter(2000);
const allowJoin = createLimiter(3);
const allowRedeem = createLimiter(10);
const allowTelemetry = createLimiter(60);

const LIMITS: Record<string, typeof allowData> = { "/api/img": allowArt, "/api/invite/join": allowJoin, "/api/invite/redeem": allowRedeem, "/api/telemetry": allowTelemetry };

/** What a visitor without an invite can reach: the way in, cards sent by friends, and the files both need. */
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
]);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    const client = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const allow = LIMITS[pathname] ?? allowData;
    if (!allow(client)) return Response.json({ error: "Too many requests. Wait a minute and try again." }, { status: 429, headers: { "retry-after": "60" } });
  }

  const secret = gateSecret();
  const { state, who } = secret ? checkPass(secret, request.cookies.get(PASS)?.value) : { state: "good", who: null };
  if (state === "none" && !OPEN.has(pathname)) {
    if (pathname.startsWith("/api/")) return Response.json({ error: "Enter your invite code to go on." }, { status: 401, headers: { "cache-control": "no-store" } });
    const door = new URL("/invite", request.url);
    if (pathname !== "/") door.searchParams.set("to", pathname + search);
    return NextResponse.redirect(door);
  }

  const response = state !== "none" && pathname === "/invite" ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  if (secret && state === "renew") response.cookies.set(passCookie(issuePass(secret, who)));
  return response;
}

export const config = { matcher: "/((?!_next/static|_next/image).*)" };
