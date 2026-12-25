import { posterOf, stillOf, type Seen, type Wrapped } from "@/lib/film/wrapped";
import { t } from "@/lib/words";
import { fromHex, NEUTRAL_TINT, rgbToOklch } from "../../color";
import { tone } from "../../made/pen";
import { markWidth } from "../../marks";
import { WATERMARK } from "../../style";
import { passage } from "../../text";
import type { ArtLayer, Box, Layer, Stage, TextLayer, VoiceId, WalkLayer } from "../../types";
import { lineUp } from "../../walk";
import { block, names, poster, small, title } from "../parts";

export interface Who {
  name: string | null;
  username: string | null;
}
/** The one name used in a sentence. */
export const called = ({ name, username }: Who) => name ?? (username && `@${username}`);

/** A year and everything the slides need to draw it. */
export interface Show {
  w: Wrapped;
  /** The strongest colour of each poster, by its address. */
  tints: ReadonlyMap<string, string>;
  /** Which of the reader's own lines is quoted. */
  line: number;
  /** Whose year it is, as they want to be named. */
  who: Who;
  /** Where others can make their own, as it is typed. */
  site: string;
}

export interface WrappedSlide {
  id: string;
  name: string;
  /** The slide in words, for whoever cannot see it. */
  says: string;
  /** The film whose colour lights it. */
  lit: Seen | null;
  seconds: number;
  /** Lettering besides the poster face. */
  voices?: VoiceId[];
  /** What stands at its foot opposite the reader's name, where that is not the year. False leaves the whole line out. */
  signed?: string | false;
  build: (stage: Stage) => (Layer | null)[];
}

export const count = (n: number, digits = 0) => n.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const films = (n: number) => t(n === 1 ? "{n} film" : "{n} films", { n: count(n) });
export const tintOf = ({ tints }: Show, seen: Seen | null) => (seen && tints.get(posterOf(seen) ?? "")) || NEUTRAL_TINT;
/** The one of these films with the strongest colour. */
export const vivid = (show: Show, among: Seen[]): Seen | null => {
  const strength = (seen: Seen) => rgbToOklch(fromHex(tintOf(show, seen))).c;
  return among.length ? among.reduce((a, b) => (strength(b) > strength(a) ? b : a)) : null;
};
export const full = (stage: Stage): Box => ({ x: 0, y: 0, w: stage.w, h: stage.h });
export const foot = ({ box }: { box: Box }) => box.y + box.h;

/** Pictures that fill the width of a card stop short of its edge by this much. */
export const EDGE = 36;

/** Height of the mark at the head of a slide, and the room it takes there. */
const MARK = 74;
const HEAD = 126;
/** What a slide itself may fill. */
export const belowMark = (stage: Stage): Stage => ({ ...stage, safe: { ...stage.safe, y: stage.safe.y + HEAD, h: stage.safe.h - HEAD } });

/**
 * Who made the picture, and whose diary site the year comes from. It stands at the head of every slide,
 * where an app's own controls leave it in sight, and nothing turns it off.
 */
export function mark(stage: Stage, site: string): Layer[] {
  const { x, y, w } = stage.safe;
  const wide = markWidth("storied", MARK);
  const left = x + wide + 18;
  const name = title(stage, "Storied IT", { x: left, y: y + 3, w: 320, h: 60 }, { face: { ...stage.faceOf("system"), tracking: -0.035 }, maxLines: 1, maxSize: 46, color: "#ffffff", id: WATERMARK, label: "Watermark" });
  const logo = { w: markWidth("letterboxd", 27), h: 27 };
  const middle = y + MARK / 2;
  const from = small(stage, "from", "Source", t("from"), { x: x + w - logo.w - 214, y: 0, w: 200 }, { size: 23, align: "right" })!;
  return [
    { type: "mark", id: "mark", label: "Watermark", mark: "storied", box: { x, y, w: wide, h: MARK } },
    name,
    { ...small(stage, "site", "Address", site, { x: left, y: foot(name) + 6, w: 480 }, { size: 23 })!, alpha: 0.82 },
    { ...from, box: { ...from.box, y: middle - from.box.h / 2 }, alpha: 0.82 },
    { type: "mark", id: "source", label: "Source", mark: "letterboxd", box: { x: x + w - logo.w, y: middle - logo.h / 2, ...logo } },
  ].map((layer) => ({ ...layer, fixed: true }) as Layer);
}

/** A shade for the mark to stand on, where pictures reach up behind it. */
export function roof({ safe, w, palette }: Stage): Layer[] {
  const [under, alpha] = [safe.y - HEAD + MARK + 20, 0.76];
  return [
    block("roof", { x: 0, y: 0, w, h: under }, palette.ground, { alpha, fixed: true, label: "Shade" }),
    block("eaves", { x: 0, y: under, w, h: 170 }, palette.ground, { veil: { from: alpha, to: 0 }, fixed: true, label: "Shade" }),
  ];
}

/** Where a slide's own content ends, above the line with the reader's name. */
export const base = ({ safe }: Stage) => safe.y + safe.h - 74;

/** Whose year it is and which, at the foot of a slide, or something else in place of the year. */
export function signature(stage: Stage, { w, who }: Show, instead?: string): (Layer | null)[] {
  const { safe, palette, type } = stage;
  const { x, w: wide } = safe;
  const y = safe.y + safe.h - 40;
  const room = wide * (instead ? 0.36 : 0.62);
  const first = small(stage, "name", "Name", called(who), { x, y, w: room }, { size: 30, strong: who.name !== null, color: who.name ? palette.ink : palette.dim });
  const taken = first ? type.width(first.lines[0].text, first.face, first.size) + 18 : 0;
  const second = who.name && who.username ? `@${who.username}` : null;
  return [
    first,
    // Next to a long name there is no room for the username.
    second && first && taken + type.width(second, stage.body, first.size) <= room ? small(stage, "username", "Username", second, { x: x + taken, y, w: room - taken + 1 }, { size: 30, color: palette.dim }) : null,
    small(stage, "year-of", "Year", instead ?? t("Wrapped {year}", { year: w.year }), { x: x + room, y, w: wide - room }, { size: instead ? 27 : 30, align: "right", color: instead ? palette.tint : palette.dim, strong: Boolean(instead) }),
  ];
}

export interface Figure {
  value: string;
  /** What it counts. */
  label: string;
}

/** Height of a row of figures. */
export const FIGURES = 134;

/** Up to three figures side by side at the foot of a slide, each over the words that say what it is. */
export function figures(stage: Stage, given: (Figure | null)[], at = 1.5): Layer[] {
  const { safe, palette } = stage;
  const all = given.filter((figure) => figure !== null).slice(0, 3);
  const top = base(stage) - FIGURES;
  const gap = 40;
  const w = (safe.w - gap * (all.length - 1)) / all.length;
  return all.flatMap(({ value, label }, i): Layer[] => {
    const x = safe.x + i * (w + gap);
    const start = at + i * 0.14;
    const number = title(stage, value, { x, y: top, w: w - 8, h: 58 }, { maxLines: 1, maxSize: 78, id: `figure-${i}`, label: "Figure" });
    return [
      ...(i ? [block(`divider-${i}`, { x: x - gap / 2 - 1, y: top, w: 2, h: FIGURES - 8 }, palette.ink, { alpha: 0.18, label: "Line", at: start })] : []),
      { ...number, box: { ...number.box, y: top + 58 - number.box.h }, at: start },
      { ...passage(stage, label, { x, y: top + 72, w: w - 4, h: 64 }, { id: `figure-label-${i}`, label: "Label", max: 28, min: 24, leading: 1.14, color: palette.dim }), at: start },
    ];
  });
}

/** Small words that stand on a picture, where a colour of the film would not always be readable. */
export const onPicture = (stage: Stage, id: string, text: string, at: { x: number; y: number; w: number }, size = 32): TextLayer => ({
  ...small(stage, id, "Label", text, at, { size, strong: true })!,
  shadow: true,
});

/** The small line that names a slide and the headline under it, with the height at which both have ended. */
export function opening(stage: Stage, name: string, text: string | null, { h = 0.13, lines = 2, size = 210, tinted = false } = {}): { layers: Layer[]; end: number } {
  const { safe, palette } = stage;
  const kicker = small(stage, "kicker", "Heading", name, safe, { size: 32, strong: true, color: tinted ? palette.ink : palette.tint })!;
  if (!text) return { layers: [kicker], end: foot(kicker) };
  const head = title(stage, text, { x: safe.x, y: foot(kicker) + 24, w: safe.w, h: safe.h * h }, { maxLines: lines, maxSize: size, id: "head", label: "Headline" });
  return { layers: [kicker, head], end: foot(head) };
}

export function picture(id: string, src: string | null, box: Box, options: Partial<ArtLayer> = {}): ArtLayer | null {
  if (!src) return null;
  return { type: "art", id, label: "Picture", box, src, treatment: "plain", crop: { x: 0.5, y: 0.35, zoom: 1 }, ...options };
}
/** A film's poster. */
export function cover(seen: Seen, box: Box, options: { id?: string; radius?: number; shadow?: boolean } = {}): ArtLayer | null {
  const layer = poster(posterOf(seen), box, options);
  return layer && { ...layer, rim: 0.15 };
}
export const still = (id: string, seen: Seen | null, box: Box, options?: Partial<ArtLayer>) => picture(id, seen && stillOf(seen), box, options);

/** Says when and how a layer comes in, where there is a layer. */
export const timed = <L extends Layer>(layer: L | null, when: Pick<Layer, "enter" | "at" | "takes">): L | null => layer && { ...layer, ...when };

/** The ground, over the lower part of a card that is all picture. */
export const shade = (stage: Stage, from: number, to = 1): Layer[] => [
  block("shade", { x: 0, y: stage.h * from, w: stage.w, h: stage.h * (to - from) + 2 }, stage.palette.ground, { fixed: true, veil: { from: 0, to: 1 }, label: "Shade" }),
  block("floor", { x: 0, y: stage.h * to, w: stage.w, h: stage.h * (1 - to) }, stage.palette.ground, { fixed: true, label: "Shade" }),
];

/** Makes a text count up to its number. */
export const counting = (layer: TextLayer, to: number, from: "left" | "center" | "right" = "left", at = 0.3): TextLayer => ({ ...layer, counts: { to, from }, at, takes: 1.5 });

/** A number on legs, as large as the box allows. Its feet are on the lower edge of the box, or on the strip that lies there. */
export function walkers(stage: Stage, id: string, figures: string, box: Box, options: Partial<WalkLayer> & { align?: "left" | "center"; pad?: number } = {}): WalkLayer {
  const { align, pad = 0, ...rest } = options;
  const { palette } = stage;
  const { size, spots } = lineUp(figures, { w: box.w - pad * 2, h: box.h - (rest.strip?.h ?? 0) }, align);
  return {
    type: "walk", id, label: "Number", box, figures, size, spots: spots.map((x) => x + pad), fixed: true,
    ink: palette.ink, far: tone(palette.tint, 0.55, 0.12), boots: palette.tint, sole: "#ffffff", ...rest,
  };
}

/** Up to `most` of a list, evenly spread when there are more. */
export const spread = <T,>(all: T[], most: number): T[] => (all.length <= most ? all : Array.from({ length: most }, (_, i) => all[Math.round((i * (all.length - 1)) / (most - 1))]));

export const day = (iso: string, month: "long" | "short" = "long") => new Intl.DateTimeFormat("en", { day: "numeric", month, timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
export const monthName = (index: number, style: "long" | "short" = "long") => new Intl.DateTimeFormat("en", { month: style, timeZone: "UTC" }).format(new Date(Date.UTC(2026, index, 1)));
/** "Drama, Action and Comedy" */
export const listed = (all: string[]) => (all.length > 2 ? t("{a} and {b}", { a: all.slice(0, -1).join(", "), b: all.at(-1)! }) : names(all));
