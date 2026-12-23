import { digest, hashCode, newCode } from "./code";
import type { Store } from "./store";

export interface Person {
  email: string;
  joinedAt: string;
  sentAt: string | null;
  /** Hash of the latest code sent. */
  code: string | null;
  /** Set while the owner has yet to decide, also for someone who used a code and asks for another. */
  waitingSince?: string | null;
  declinedAt?: string | null;
  /** The visit they last asked from. Their address is kept there, and erased with it. */
  askedIn?: string | null;
}

export interface Invite {
  person: string;
  madeAt: string;
  usedAt: string | null;
}

const personAt = (id: string) => `people/${id}.json`;
const inviteAt = (hash: string) => `codes/${hash}.json`;

/** How long one address waits before it can be sent another code. */
const PAUSE_MS = 30 * 60_000;

/** Codes sent by themselves in one day. Past this people wait for the owner, so a flood of requests cannot use up the mailbox. */
const DAILY = 100;

type Send = (email: string, code: string) => Promise<void>;

const isWaiting = ({ sentAt, waitingSince, declinedAt }: Person) => !declinedAt && (!sentAt || !!waitingSince);

export const statusOf = (person: Person): "waiting" | "declined" | "sent" => (person.declinedAt ? "declined" : isWaiting(person) ? "waiting" : "sent");

/**
 * Someone asks for an invite. With `auto` a code goes out at once, otherwise they wait for the owner. People who
 * were let in before and never used their code get a fresh one either way. While the owner decides, the answer is
 * always "listed", so that nobody can find out whose address is on the list. `send` is null without an email account.
 */
export async function join(store: Store, email: string, send: Send | null, { auto = true, now = new Date(), visit = null }: { auto?: boolean; now?: Date; visit?: string | null } = {}): Promise<"sent" | "listed"> {
  const id = digest(email);
  const known = await store.read<Person>(personAt(id));
  const before = known?.data;
  const answer = auto && send ? "sent" : "listed";
  if (before?.declinedAt) return answer;
  if (before?.sentAt && now.getTime() - Date.parse(before.sentAt) < PAUSE_MS) return answer;

  const unused = !!before?.code && !isWaiting(before) && (await store.read<Invite>(inviteAt(before.code)))?.data.usedAt === null;
  if (send && (unused || auto) && (await underDailyLimit(store, now))) {
    await deliver(store, id, email, known, send, now, visit);
    return answer;
  }
  if (!before || !isWaiting(before)) {
    const person: Person = { email, joinedAt: before?.joinedAt ?? now.toISOString(), sentAt: before?.sentAt ?? null, code: before?.code ?? null, waitingSince: now.toISOString(), askedIn: visit };
    await store.write(personAt(id), person, known?.tag);
  }
  return "listed";
}

/** Sends a new code, which ends the one before it. */
async function deliver(store: Store, id: string, email: string, known: { data: Person; tag: string } | null, send: Send, now: Date, visit = known?.data.askedIn ?? null): Promise<void> {
  const code = newCode();
  const hash = hashCode(code);
  const person: Person = { email, joinedAt: known?.data.joinedAt ?? now.toISOString(), sentAt: now.toISOString(), code: hash, askedIn: visit };
  const tag = await store.write(personAt(id), person, known?.tag);
  // The same address was sent twice at once, and the other request is dealing with it.
  if (!tag) return;

  try {
    await store.write(inviteAt(hash), { person: id, madeAt: now.toISOString(), usedAt: null } satisfies Invite);
    await send(email, code);
  } catch (error) {
    await store.write(personAt(id), known?.data ?? { ...person, sentAt: null, code: null }, tag);
    await store.remove(inviteAt(hash));
    throw error;
  }

  const old = known?.data.code;
  if (old && !(await store.read<Invite>(inviteAt(old)))?.data.usedAt) await store.remove(inviteAt(old));
}

/** The owner lets someone in, or changes their mind about someone they turned down. */
export async function approve(store: Store, id: string, send: Send, now = new Date()): Promise<boolean> {
  const known = await store.read<Person>(personAt(id));
  if (!known) return false;
  // Pressed twice, or approved in another tab.
  if (statusOf(known.data) !== "sent") await deliver(store, id, known.data.email, known, send, now);
  return true;
}

export async function decline(store: Store, id: string, now = new Date()): Promise<boolean> {
  const known = await store.read<Person>(personAt(id));
  if (!known) return false;
  if (isWaiting(known.data)) await store.write(personAt(id), { ...known.data, waitingSince: null, declinedAt: now.toISOString() } satisfies Person, known.tag);
  return true;
}

const SETTINGS = "settings/invites.json";
const COUNT = "settings/sent-today.json";

/** Off until the owner turns it on. */
export const isAuto = async (store: Store) => (await store.read<{ auto: boolean }>(SETTINGS))?.data.auto ?? false;

export async function setAuto(store: Store, auto: boolean): Promise<void> {
  await store.write(SETTINGS, { auto }, (await store.read(SETTINGS))?.tag);
}

async function underDailyLimit(store: Store, now: Date): Promise<boolean> {
  const day = now.toISOString().slice(0, 10);
  const known = await store.read<{ day: string; count: number }>(COUNT);
  const count = known?.data.day === day ? known.data.count : 0;
  if (count >= DAILY) return false;
  await store.write(COUNT, { day, count: count + 1 }, known?.tag);
  return true;
}

/** Short and meaningless on its own. It joins a visit to an invite, so that someone who met a bug can be written to. */
export const nameOf = (person: string) => person.slice(0, 16);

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
