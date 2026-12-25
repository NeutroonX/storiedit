import { z } from "zod";
import { FEEDBACK_ID, settleFeedback } from "@/lib/server/feedback";
import { errorResponse } from "@/lib/server/http";
import { asOwner } from "@/lib/server/owner-guard";

const Body = z.object({ action: z.enum(["done", "open", "delete"]), id: z.string().regex(FEEDBACK_ID) });

export function POST(request: Request) {
  return asOwner(async (store) => {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) return errorResponse("That is not something this page sends.", 400);
    if (!store) return errorResponse("The database is not connected yet.", 503);
    const found = await settleFeedback(store, body.data.id, body.data.action);
    return found ? Response.json({ status: "done" }) : errorResponse("That message is gone already.", 404);
  });
}
