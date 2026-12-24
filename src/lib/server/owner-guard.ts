import "server-only";
import { cookies } from "next/headers";
import type { SignIn } from "@/lib/owner";
import { errorResponse } from "./http";
import { gateSecret } from "./invite/pass";
import { inviteStore, type Store } from "./invite/store";
import { checkSession, OWNER_COOKIE, readLog } from "./owner";
import { database } from "./supabase";

const shut = () => errorResponse("This page opens with the owner's code.", 403);

/** Every owner's route starts here. `store` is null on a copy without a database. */
export async function asOwner(work: (store: Store | null, signIns: SignIn[]) => Promise<Response>): Promise<Response> {
  const secret = gateSecret();
  const session = (await cookies()).get(OWNER_COOKIE)?.value;
  // Checked before the database is asked anything.
  if (!secret || !checkSession(secret, session)) return shut();
  const store = database() ? inviteStore() : null;
  try {
    const log = store && (await readLog(store));
    if (log && !checkSession(secret, session, log.validFrom)) return shut();
    return await work(store, log?.signIns ?? []);
  } catch (error) {
    console.error("The owner's page could not finish.", error instanceof Error ? error.message : error);
    return errorResponse("That did not work. Try again in a minute.", 502);
  }
}
