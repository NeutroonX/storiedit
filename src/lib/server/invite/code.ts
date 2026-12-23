import { createHash, randomBytes } from "node:crypto";

/** Thirty-two signs without I, L, O and U, so a code survives being read aloud or copied by hand. */
const SIGNS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** Each sign is five random bits: twelve of them are far beyond guessing. */
export function newCode(length = 12): string {
  const signs = Array.from(randomBytes(length), (byte) => SIGNS[byte & 31]).join("");
  return signs.match(/.{1,4}/g)!.join("-");
}

const tidy = (typed: string) => typed.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");

export const digest = (text: string) => createHash("sha256").update(text).digest("hex");

/** Only this is ever kept. Spaces, dashes and small letters make no difference. */
export const hashCode = (typed: string) => digest(tidy(typed));
