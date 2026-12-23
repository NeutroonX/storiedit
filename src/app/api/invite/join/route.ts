import { z } from "zod";
import { addressOf, placeOf } from "@/lib/server/client";
import { errorResponse } from "@/lib/server/http";
import { isAuto, join } from "@/lib/server/invite/invites";
import { mailer } from "@/lib/server/invite/mail";
import { inviteStore } from "@/lib/server/invite/store";
import { database, type Database } from "@/lib/server/supabase";
import { readAgent } from "@/lib/telemetry/device";

const Body = z.object({
  /** Missing when a browser has no safe way to make one. */
  visit: z.uuid().nullish(),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
});

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return errorResponse("Enter a full email address.", 400);
  try {
    const store = inviteStore();
    // Without a database there is no owner's page to approve anyone on.
    const ask = database();
    const auto = !ask || (await isAuto(store));
    const visit = ask && (await noteAsk(ask, body.data.visit ?? crypto.randomUUID(), request.headers));
    return Response.json({ status: await join(store, body.data.email, mailer, { auto, visit }) });
  } catch (error) {
    console.error("An invite could not be sent.", error instanceof Error ? error.message : error);
    return errorResponse("The invite could not be sent. Try again in a minute.", 502);
  }
}

/** Where a request for an invite came from. Usually the visit is known already, and then nothing is changed. */
async function noteAsk(ask: Database, id: string, headers: Headers): Promise<string | null> {
  const { browser, system, model } = readAgent(headers.get("user-agent") ?? "");
  const visit = { id, ip: addressOf(headers), country: placeOf(headers, "country"), region: placeOf(headers, "country-region"), city: placeOf(headers, "city"), device: { browser, system, model } };
  try {
    await ask("visits?on_conflict=id", { method: "POST", prefer: "resolution=ignore-duplicates", body: visit });
    return id;
  } catch (error) {
    // Joining the list matters more.
    console.error("A visit could not be noted.", error instanceof Error ? error.message : error);
    return null;
  }
}
