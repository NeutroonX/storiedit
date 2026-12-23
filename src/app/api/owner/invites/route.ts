import { z } from "zod";
import { errorResponse } from "@/lib/server/http";
import { approve, decline, setAuto } from "@/lib/server/invite/invites";
import { mailer } from "@/lib/server/invite/mail";
import { asOwner } from "@/lib/server/owner-guard";

const id = z.string().regex(/^[0-9a-f]{64}$/);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), id }),
  z.object({ action: z.literal("decline"), id }),
  z.object({ action: z.literal("auto"), on: z.boolean() }),
]);

export function POST(request: Request) {
  return asOwner(async (store) => {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) return errorResponse("That is not something this page sends.", 400);
    if (!store) return errorResponse("The database is not connected yet.", 503);

    if (body.data.action === "auto") {
      await setAuto(store, body.data.on);
      return Response.json({ status: "done" });
    }
    if (body.data.action === "approve" && !mailer) return errorResponse("The site has no email account to send from yet.", 503);
    const found = body.data.action === "approve" ? await approve(store, body.data.id, mailer!) : await decline(store, body.data.id);
    return found ? Response.json({ status: "done" }) : errorResponse("That person is no longer on the list.", 404);
  });
}
