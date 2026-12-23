import { cookies } from "next/headers";
import { z } from "zod";
import { errorResponse } from "@/lib/server/http";
import { redeem } from "@/lib/server/invite/invites";
import { gateSecret, issuePass, passCookie } from "@/lib/server/invite/pass";
import { inviteStore } from "@/lib/server/invite/store";

const Body = z.object({ code: z.string().min(1).max(64) });
const masters = (process.env.MASTER_CODE_HASHES ?? "").split(",").map((hash) => hash.trim()).filter(Boolean);

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return errorResponse("Enter your invite code.", 400);
  const secret = gateSecret();
  if (!secret) return Response.json({ status: "in" });
  let who: string;
  try {
    const answer = await redeem(inviteStore(), body.data.code, masters);
    if (answer.status !== "in") {
      return answer.status === "used"
        ? errorResponse("That code has already been used. Ask for a new one with your email.", 409)
        : errorResponse("That code is not valid. Check it and try again.", 404);
    }
    who = answer.who;
  } catch (error) {
    console.error("A code could not be checked.", error instanceof Error ? error.message : error);
    return errorResponse("The code could not be checked. Try again in a minute.", 502);
  }
  (await cookies()).set(passCookie(issuePass(secret, who)));
  return Response.json({ status: "in" });
}
