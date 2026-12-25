import { cookies } from "next/headers";
import { z } from "zod";
import { FEEDBACK_KINDS, FEEDBACK_MAX } from "@/lib/feedback";
import { keepFeedback } from "@/lib/server/feedback";
import { errorResponse } from "@/lib/server/http";
import { checkPass, gateSecret, PASS } from "@/lib/server/invite/pass";
import { database } from "@/lib/server/supabase";
import { readAgent } from "@/lib/telemetry/device";

const Body = z.object({
  kind: z.enum(FEEDBACK_KINDS),
  text: z.string().trim().min(1).max(FEEDBACK_MAX),
  page: z.string().max(200),
});

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return errorResponse("Write a few words first.", 400);
  const ask = database();
  if (!ask) return errorResponse("This copy of the site has nowhere to keep messages.", 503);
  const secret = gateSecret();
  const invite = secret ? checkPass(secret, (await cookies()).get(PASS)?.value).who : null;
  try {
    const kept = await keepFeedback(ask, { ...body.data, invite, device: readAgent(request.headers.get("user-agent") ?? "") });
    return kept ? Response.json({ status: "sent" }) : errorResponse("Too many messages came in today. Try again tomorrow.", 429);
  } catch (error) {
    console.error("A message could not be kept.", error instanceof Error ? error.message : error);
    return errorResponse("Your message could not be sent. Try again in a minute.", 502);
  }
}
