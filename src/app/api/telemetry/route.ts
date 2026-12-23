import { cookies } from "next/headers";
import { checkPass, gateSecret, PASS } from "@/lib/server/invite/pass";
import { errorResponse } from "@/lib/server/http";
import { database } from "@/lib/server/supabase";
import { Batch } from "@/lib/telemetry/events";

const MAX_BYTES = 100_000;

export async function POST(request: Request) {
  const ask = database();
  if (!ask) return Response.json({ on: false });
  const body = await request.text();
  const batch = body.length <= MAX_BYTES ? Batch.safeParse(parse(body)) : null;
  if (!batch?.success) return errorResponse("That is not something this site sends.", 400);

  const { visit, device, events } = batch.data;
  const secret = gateSecret();
  const { who } = secret ? checkPass(secret, (await cookies()).get(PASS)?.value) : { who: null };
  const place = (name: string) => decode(request.headers.get(`x-vercel-ip-${name}`));
  const now = Date.now();
  try {
    await ask("visits?on_conflict=id", {
      method: "POST",
      prefer: "resolution=merge-duplicates",
      body: {
        id: visit,
        seen_at: new Date(now).toISOString(),
        invite: who,
        ip: request.headers.get("x-forwarded-for")?.split(",")[0].trim() || null,
        country: place("country"),
        region: place("country-region"),
        city: place("city"),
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

/** City names arrive encoded, as headers only carry plain letters. */
function decode(value: string | null): string | null {
  try {
    return value && decodeURIComponent(value).slice(0, 100);
  } catch {
    return null;
  }
}
