import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { z } from "zod";
import { NEUTRAL } from "@/lib/engine/grade";
import { LONGEST_REVIEW } from "@/lib/film/excerpt";
import { isMade, readMade } from "./made/name";
import { TEMPLATES, type TemplateId } from "./templates";
import { VOICE_IDS } from "./voices";

/**
 * A shared card travels inside its own link, so publishing stores nothing.
 * Anything read back from a link is untrusted and goes through this schema.
 */
const HOSTS = ["a.ltrbxd.com", "image.tmdb.org", "images.metahub.space"];
const found = (src: string) => URL.canParse(src) && new URL(src).protocol === "https:" && HOSTS.includes(new URL(src).hostname);
const Art = z
  .string()
  .max(1200)
  .refine((src) => {
    if (!isMade(src)) return found(src);
    const made = readMade(src);
    return made !== null && (made.picture === null || found(made.picture));
  })
  .nullable();
const Rating = z.number().min(0.5).max(5).nullable();
const Hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const Voice = z.enum(VOICE_IDS);
const Share = z.number().min(0).max(1);
const Shift = z.number().min(-1).max(1);

const Look = z.object({
  exposure: Shift, contrast: Shift, saturation: Shift, warmth: Shift, fade: Share, vignette: Share,
  grain: Share, fringe: Share, halftone: Share, blur: Share, duotone: Share, shadow: Hex, light: Hex,
});

const Film = z.object({
  t: z.string().min(1).max(200),
  y: z.number().int().nullable(),
  r: Rating,
  p: Art,
});

const SharedCard = z.object({
  template: z.string().refine((id): id is TemplateId => id in TEMPLATES),
  format: z.enum(["story", "portrait", "square", "wide"]),
  voice: Voice,
  tint: Hex,
  show: z.object({ review: z.boolean().default(true), rating: z.boolean(), date: z.boolean(), credits: z.boolean(), rewatch: z.boolean(), handle: z.boolean() }),
  handle: z.string().max(30).nullable(),
  title: z.string().max(200),
  films: z.array(Film).min(1).max(9),
  /** Single-film cards only. */
  film: z
    .object({
      still: Art,
      quote: z.string().max(LONGEST_REVIEW).nullable(),
      watchedOn: z.iso.date().nullable(),
      rewatch: z.boolean(),
      directors: z.array(z.string().max(120)).max(3),
      cast: z.array(z.string().max(120)).max(6),
      genres: z.array(z.string().max(60)).max(3).default([]),
      runtime: z.number().int().positive().nullable(),
      tagline: z.string().max(300).nullable(),
    })
    .nullable(),
  // Links made before these existed still open, so each has a default.
  rating: z.enum(["stars", "outlined", "number"]).default("stars"),
  treatment: z.enum(["plain", "tinted", "soft"]).nullable().default(null),
  grade: Look.default(NEUTRAL),
  frame: z.object({ width: z.number().min(0).max(200), radius: z.number().min(0).max(300), color: Hex }).nullable().default(null),
  logo: z.object({ src: Art.unwrap(), w: z.number().positive().max(4000), h: z.number().positive().max(4000) }).nullable().default(null),
  ground: Art.default(null),
  words: z.record(z.string().max(40), z.object({ text: z.string().max(LONGEST_REVIEW).optional(), voice: Voice.optional() })).default({}),
  /** Off for older links, which look as they did when they were sent. */
  watermark: z.boolean().default(false),
  extras: z.array(z.object({ id: z.string().max(40), kind: z.enum(["text", "stamp"]) })).max(20).default([]),
  edits: z.record(
    z.string().max(40),
    z.object({
      dx: z.number(),
      dy: z.number(),
      scale: z.number().min(0.1).max(5),
      rotate: z.number().min(-360).max(360).optional(),
      opacity: Share.optional(),
      color: Hex.optional(),
      depth: z.union([z.literal(-1), z.literal(1)]).optional(),
      hidden: z.boolean().optional(),
      crop: z.object({ x: z.number(), y: z.number(), zoom: z.number().min(1).max(4) }).optional(),
    }),
  ),
});
export type SharedCard = z.infer<typeof SharedCard>;

const MAX_LINK = 6000;

export function encodeCard(card: SharedCard): string {
  const bytes = deflateSync(strToU8(JSON.stringify(SharedCard.parse(card))), { level: 9 });
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeCard(code: string): SharedCard | null {
  if (!code || code.length > MAX_LINK) return null;
  try {
    const binary = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
    // The output buffer is fixed, so a crafted link cannot expand without limit.
    const bytes = inflateSync(Uint8Array.from(binary, (char) => char.charCodeAt(0)), { out: new Uint8Array(64 * 1024) });
    return SharedCard.parse(JSON.parse(strFromU8(bytes)));
  } catch {
    return null;
  }
}
