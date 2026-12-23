import { cookies } from "next/headers";
import { z } from "zod";
import { errorResponse } from "@/lib/server/http";
import { gateSecret } from "@/lib/server/invite/pass";
import { inviteStore } from "@/lib/server/invite/store";
import { masterHashes } from "@/lib/server/invite/masters";
import { endAllSessions, isOwnerCode, issueSession, noteSignIn, sessionCookie } from "@/lib/server/owner";
import { asOwner } from "@/lib/server/owner-guard";
import { database } from "@/lib/server/supabase";

const Code = z.object({ code: z.string().min(1).max(64) });
const End = z.object({ everywhere: z.boolean() });

export async function POST(request: Request) {
  const body = Code.safeParse(await request.json().catch(() => null));
  const secret = gateSecret();
  const ok = !!secret && body.success && isOwnerCode(body.data.code, masterHashes());
  if (database()) await noteSignIn(inviteStore(), ok, request.headers).catch((error: unknown) => console.error("A sign-in could not be noted.", error instanceof Error ? error.message : error));
  if (!ok) return errorResponse("That is not the owner's code.", 403);
  (await cookies()).set(sessionCookie(issueSession(secret)));
  return Response.json({ status: "in" });
}

export async function DELETE(request: Request) {
  const { everywhere } = End.catch({ everywhere: false }).parse(await request.json().catch(() => null));
  return asOwner(async (store) => {
    if (everywhere && store && !(await endAllSessions(store))) return errorResponse("That did not work. Try again.", 502);
    (await cookies()).set(sessionCookie(""));
    return Response.json({ status: "out" });
  });
}
