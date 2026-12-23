import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * The cookie that keeps a browser let in: a date, a random number and which invite it came from,
 * signed so that only this server can make one.
 */
export const PASS = "storied-pass";

const DAY = 86_400;
/** The longest life browsers allow a cookie. Each visit after the first month starts it again. */
const LIFE = 400 * DAY;
const RENEW_AFTER = 30 * DAY;

/** Without a secret there is no gate, so a copy of this project runs open until its owner sets one. */
export const gateSecret = () => process.env.INVITE_SECRET || null;

const seconds = () => Math.floor(Date.now() / 1000);
const sign = (secret: string, body: string) => createHmac("sha256", secret).update(`pass:${body}`).digest("base64url");

export function issuePass(secret: string, who: string | null, now = seconds()): string {
  const body = [now, randomBytes(12).toString("base64url"), ...(who ? [who] : [])].join(".");
  return `${body}.${sign(secret, body)}`;
}

const NONE = { state: "none", who: null } as const;

/** `who` is null for browsers let in before passes said so. */
export function checkPass(secret: string, pass: string | undefined, now = seconds()): { state: "none" | "good" | "renew"; who: string | null } {
  const end = pass?.lastIndexOf(".") ?? -1;
  if (!pass || end < 0) return NONE;
  const body = pass.slice(0, end);
  const given = Buffer.from(pass.slice(end + 1));
  const wanted = Buffer.from(sign(secret, body));
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return NONE;
  const [issued, , who = null] = body.split(".");
  const age = now - Number(issued);
  if (!(age < LIFE)) return NONE;
  return { state: age > RENEW_AFTER ? "renew" : "good", who };
}

export const passCookie = (value: string) =>
  ({ name: PASS, value, httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: LIFE }) as const;
