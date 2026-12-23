import { NextResponse, type NextRequest } from "next/server";
import { createLimiter } from "@/lib/server/rate-limit";

// A full year of films is looked up in one go, so the data limit leaves room for that.
const allowData = createLimiter(600);
const allowArt = createLimiter(2000);

export function proxy(request: NextRequest) {
  const client = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const allow = request.nextUrl.pathname === "/api/img" ? allowArt : allowData;
  if (allow(client)) return NextResponse.next();
  return Response.json({ error: "Too many requests. Wait a minute and try again." }, { status: 429, headers: { "retry-after": "60" } });
}

export const config = { matcher: "/api/:path*" };
