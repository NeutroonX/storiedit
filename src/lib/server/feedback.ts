import "server-only";
import type { FeedbackKind } from "@/lib/feedback";
import { tableStore, type Store } from "./invite/store";
import type { Database } from "./supabase";

export interface Feedback {
  kind: FeedbackKind;
  text: string;
  at: string;
  /** Where on the site it was written. */
  page: string;
  /** The invite its writer came in with, which says whom to answer. */
  invite: string | null;
  device: { browser: string; system: string; model: string | null };
  doneAt: string | null;
}

/** Messages kept in one day. Nobody can fill the database, which the waitlist needs too. */
const DAILY = 100;
const DAY = 86_400_000;

/** They begin with the time, so that the newest can be asked for first. */
export const FEEDBACK_ID = /^\d{13}-[0-9a-f]{8}$/;
const pathOf = (id: string) => `feedback/${id}.json`;
export const idOf = (path: string) => path.slice("feedback/".length, -".json".length);

/** False once a day's worth has come in. */
export async function keepFeedback(ask: Database, message: Omit<Feedback, "at" | "doneAt">, now = Date.now()): Promise<boolean> {
  const { rows } = await ask(`records?select=path&path=like.feedback/*&path=gte.feedback/${now - DAY}&limit=${DAILY}`);
  if (rows.length >= DAILY) return false;
  const id = `${now}-${crypto.randomUUID().slice(0, 8)}`;
  await tableStore(ask).write(pathOf(id), { ...message, at: new Date(now).toISOString(), doneAt: null } satisfies Feedback);
  return true;
}

/** The owner is through with a message, opens it again, or throws it away. False when it is gone already. */
export async function settleFeedback(store: Store, id: string, action: "done" | "open" | "delete", now = new Date()): Promise<boolean> {
  const known = await store.read<Feedback>(pathOf(id));
  if (!known) return false;
  if (action === "delete") await store.remove(pathOf(id));
  else await store.write(pathOf(id), { ...known.data, doneAt: action === "done" ? now.toISOString() : null } satisfies Feedback, known.tag);
  return true;
}
