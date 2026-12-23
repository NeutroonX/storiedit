/** Vercel writes these headers itself, so a visitor cannot make them up. */
export const addressOf = (headers: Headers) => headers.get("x-forwarded-for")?.split(",")[0].trim() || null;

/** One home or phone holds a whole block of the newer addresses, so the block counts as one visitor. */
export function clientOf(headers: Headers): string {
  const address = addressOf(headers) ?? "local";
  if (!address.includes(":") || address.includes(".")) return address;
  const [head, tail = ""] = address.split("::");
  const start = head.split(":").filter(Boolean);
  const end = tail.split(":").filter(Boolean);
  const full = address.includes("::") ? [...start, ...Array<string>(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end] : start;
  return full.slice(0, 4).map((part) => part.toLowerCase().replace(/^0+(?=.)/, "")).join(":");
}

/** City names arrive encoded, as headers only carry plain letters. */
export function placeOf(headers: Headers, name: "country" | "country-region" | "city"): string | null {
  const value = headers.get(`x-vercel-ip-${name}`);
  try {
    return value && decodeURIComponent(value).slice(0, 100);
  } catch {
    return null;
  }
}
