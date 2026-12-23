import { cookies } from "next/headers";
import { addressOf, placeOf } from "@/lib/server/client";
import { checkPass, gateSecret, PASS } from "@/lib/server/invite/pass";
import { errorResponse } from "@/lib/server/http";
import { database, type Database } from "@/lib/server/supabase";
import { Batch } from "@/lib/telemetry/events";

const MAX_BYTES = 100_000;

/** Notes kept in one day. Nobody can fill the database, which the waitlist needs too, by sending made-up ones. */
const DAILY = 30_000;
const CHECK_MS = 5 * 60_000;
let full = false;
let checkedAt = 0;

async function isFull(ask: Database, now: number): Promise<boolean> {
  if (now - checkedAt < CHECK_MS) return full;
  checkedAt = now;
  const newest = (await ask("events?select=id&order=id.desc&limit=1")).rows as { id: number }[];
  const first = (await ask(`events?select=id&at=gte.${new Date(now - 86_400_000).toISOString()}&order=at.asc&limit=1`)).rows as { id: number }[];
  full = !!newest[0] && !!first[0] && newest[0].id - first[0].id > DAILY;
  return full;
}

export async function POST(request: Request) {
  const ask = database();
  if (!ask) return Response.json({ on: false });
  const body = await request.text();
  const batch = body.length <= MAX_BYTES ? Batch.safeParse(parse(body)) : null;
  if (!batch?.success) return errorResponse("That is not something this site sends.", 400);

  const { visit, device, events } = batch.data;
  const secret = gateSecret();
  const { who } = secret ? checkPass(secret, (await cookies()).get(PASS)?.value) : { who: null };
  const now = Date.now();
  try {
    if (await isFull(ask, now)) return Response.json({ on: true });
    await ask("visits?on_conflict=id", {
      method: "POST",
      prefer: "resolution=merge-duplicates",
      body: {
        id: visit,
        seen_at: new Date(now).toISOString(),
        invite: who,
        ip: addressOf(request.headers),
        country: placeOf(request.headers, "country"),
        region: placeOf(request.headers, "country-region"),
        city: placeOf(request.headers, "city"),
        app: process.env.VERCEL_DEPLOYMENT_ID ?? null,
        device,
      },
    });
    await ask("events", { method: "POST", body: events.map(({ ago, detail = null, ...event }) => ({ ...event, detail, visit, at: new Date(now - ago).toISOString() })) });
  } catch (error) {
    console.error("Telemetry could not be saved.", error instanceof Error ? error.message : error);
    return errorResponse("Not saved.", 502);
  }
  return Response.json({ on: true });
}

function parse(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}
