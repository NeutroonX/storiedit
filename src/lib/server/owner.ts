import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SignIn } from "@/lib/owner";
import { readAgent } from "@/lib/telemetry/device";
import { placeOf } from "./client";
import { hashCode } from "./invite/code";
import type { Store } from "./invite/store";

/**
 * The owner's page has its own sign-in. The cookie lasts half a day, is only sent to the owner's own addresses and
 * never along with a request that another site started. An invite, or a master code used at the door, opens nothing here.
 */
export const OWNER_COOKIE = "storied-owner";
const LIFE = 12 * 3600;

const seconds = () => Math.floor(Date.now() / 1000);
const sign = (secret: string, body: string) => createHmac("sha256", secret).update(`owner:${body}`).digest("base64url");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function issueSession(secret: string, now = seconds()): string {
  const body = `${now}.${randomBytes(18).toString("base64url")}`;
  return `${body}.${sign(secret, body)}`;
}

/** `validFrom` moves forward when the owner signs out everywhere. */
export function checkSession(secret: string, session: string | undefined, validFrom = 0, now = seconds()): boolean {
  const [issued, nonce, signature, ...more] = session?.split(".") ?? [];
  if (!signature || more.length || !same(Buffer.from(signature).toString("hex"), Buffer.from(sign(secret, `${issued}.${nonce}`)).toString("hex"))) return false;
  const age = now - Number(issued);
  return age >= 0 && age < LIFE && Number(issued) >= validFrom;
}

export const sessionCookie = (value: string) =>
  ({ name: OWNER_COOKIE, value, httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/api/owner", maxAge: value ? LIFE : 0 }) as const;

export const isOwnerCode = (typed: string, masters: string[]) => !!masters[0] && same(hashCode(typed), masters[0]);

interface Log {
  validFrom: number;
  signIns: SignIn[];
}

const LOG = "owner/log.json";
const KEPT = 20;

export async function readLog(store: Store): Promise<Log> {
  return (await store.read<Log>(LOG))?.data ?? { validFrom: 0, signIns: [] };
}

/** Changes the log, starting over when something else changed it in between. */
async function change(store: Store, edit: (log: Log) => Log): Promise<boolean> {
  for (let tries = 0; tries < 4; tries++) {
    const known = await store.read<Log>(LOG);
    if (await store.write(LOG, edit(known?.data ?? { validFrom: 0, signIns: [] }), known?.tag)) return true;
  }
  return false;
}

/** Wrong codes are noted too, so that the owner can see someone trying. */
export function noteSignIn(store: Store, ok: boolean, headers: Headers): Promise<boolean> {
  const { browser, system } = readAgent(headers.get("user-agent") ?? "");
  const place = [placeOf(headers, "city"), placeOf(headers, "country")].filter(Boolean).join(", ") || null;
  const entry: SignIn = { at: new Date().toISOString(), ok, device: `${browser}, ${system}`, place };
  return change(store, (log) => {
    // Wrong codes cannot push out the record of who really got in.
    const signIns = [entry, ...log.signIns];
    return { ...log, signIns: [...signIns.filter((item) => item.ok).slice(0, KEPT), ...signIns.filter((item) => !item.ok).slice(0, KEPT)].sort((a, b) => b.at.localeCompare(a.at)) };
  });
}

/** Ends every sign-in made up to and including this second. */
export const endAllSessions = (store: Store) => change(store, (log) => ({ ...log, validFrom: seconds() + 1 }));
