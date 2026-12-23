import { digest, hashCode, newCode } from "./code";
import type { Store } from "./store";

export interface Person {
  email: string;
  joinedAt: string;
  sentAt: string | null;
  /** Hash of the latest code sent. */
  code: string | null;
}

export interface Invite {
  person: string;
  madeAt: string;
  usedAt: string | null;
}

const personAt = (id: string) => `people/${id}.json`;
const inviteAt = (hash: string) => `codes/${hash}.json`;

/** How long one address waits before it can be sent another code. */
const PAUSE_MS = 5 * 60_000;

/**
 * Puts an address on the list and sends it a code that works once. Asking again sends a new code and ends
 * the old one. `send` is null while the site has no way to send email, and the address is kept for later.
 */
export async function join(store: Store, email: string, send: ((email: string, code: string) => Promise<void>) | null, now = new Date()): Promise<"sent" | "listed"> {
  const id = digest(email);
  const known = await store.read<Person>(personAt(id));
  if (known?.data.sentAt && now.getTime() - Date.parse(known.data.sentAt) < PAUSE_MS) return "sent";
  if (known && !send) return "listed";

  const code = newCode();
  const hash = hashCode(code);
  const person: Person = { email, joinedAt: known?.data.joinedAt ?? now.toISOString(), sentAt: send && now.toISOString(), code: send && hash };
  const tag = await store.write(personAt(id), person, known?.tag);
  // The same address was sent twice at once, and the other request is dealing with it.
  if (!tag || !send) return send ? "sent" : "listed";

  try {
    await store.write(inviteAt(hash), { person: id, madeAt: now.toISOString(), usedAt: null } satisfies Invite);
    await send(email, code);
  } catch (error) {
    await store.write(personAt(id), { ...person, sentAt: null, code: known?.data.code ?? null }, tag);
    await store.remove(inviteAt(hash));
    throw error;
  }

  const old = known?.data.code;
  if (old && !(await store.read<Invite>(inviteAt(old)))?.data.usedAt) await store.remove(inviteAt(old));
  return "sent";
}

/** Short and meaningless on its own. It joins a visit to an invite, so that someone who met a bug can be written to. */
export const nameOf = (person: string) => person.slice(0, 16);

/** The first master code also opens the owner's page. */
export const OWNER = "master-1";

export type Answer = { status: "in"; who: string } | { status: "used" | "unknown" };

/** Uses a code up. Master codes are never used up, and work even when the store cannot be reached. */
export async function redeem(store: Store, typed: string, masters: string[], now = new Date()): Promise<Answer> {
  const hash = hashCode(typed);
  const master = masters.indexOf(hash);
  if (master >= 0) return { status: "in", who: `master-${master + 1}` };
  const invite = await store.read<Invite>(inviteAt(hash));
  if (!invite) return { status: "unknown" };
  if (invite.data.usedAt) return { status: "used" };
  const mine = await store.write(inviteAt(hash), { ...invite.data, usedAt: now.toISOString() }, invite.tag);
  return mine ? { status: "in", who: nameOf(invite.data.person) } : { status: "used" };
}
