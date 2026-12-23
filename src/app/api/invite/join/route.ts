import { z } from "zod";
import { errorResponse } from "@/lib/server/http";
import { join } from "@/lib/server/invite/invites";
import { mailer } from "@/lib/server/invite/mail";
import { inviteStore } from "@/lib/server/invite/store";

const Body = z.object({ email: z.string().trim().toLowerCase().max(254).pipe(z.email()) });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return errorResponse("Enter a full email address.", 400);
  try {
    return Response.json({ status: await join(inviteStore(), body.data.email, mailer) });
  } catch (error) {
    console.error("An invite could not be sent.", error instanceof Error ? error.message : error);
    return errorResponse("The invite could not be sent. Try again in a minute.", 502);
  }
}
