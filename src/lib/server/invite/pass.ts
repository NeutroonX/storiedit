import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * The cookie that keeps a browser let in. It holds no personal details: a date and a random number,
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

export function issuePass(secret: string, now = seconds()): string {
  const body = `${now}.${randomBytes(12).toString("base64url")}`;
  return `${body}.${sign(secret, body)}`;
}

export function checkPass(secret: string, pass: string | undefined, now = seconds()): "none" | "good" | "renew" {
  const end = pass?.lastIndexOf(".") ?? -1;
  if (!pass || end < 0) return "none";
  const body = pass.slice(0, end);
  const given = Buffer.from(pass.slice(end + 1));
  const wanted = Buffer.from(sign(secret, body));
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return "none";
  const age = now - Number.parseInt(body, 10);
  if (!(age < LIFE)) return "none";
  return age > RENEW_AFTER ? "renew" : "good";
}

export const passCookie = (value: string) =>
  ({ name: PASS, value, httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: LIFE }) as const;
