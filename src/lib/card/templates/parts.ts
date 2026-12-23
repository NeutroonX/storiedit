import { translate, type Locale, type Message, type Values } from "@/lib/i18n";
import type { DiaryEntry } from "@/lib/film/types";
import { headline, line, type Align } from "../text";
import type { ArtLayer, Box, Crop, Face, Fade, FilmSubject, Layer, ShapeLayer, Stage, StarsLayer, TextLayer, Treatment } from "../types";

export const isWide = (stage: Stage) => stage.w > stage.h;
export const isTall = (stage: Stage) => stage.h / stage.w > 1.5;

export const say = (stage: Stage, message: Message, values?: Values) => translate(stage.locale, message, values);

/** Stories are read at arm's length, so their small print is set larger. */
const print = (stage: Stage, size: number) => Math.round(size * (isTall(stage) ? 1.2 : 1));

export function insetBox(box: Box, by: number): Box {
  return { x: box.x + by, y: box.y + by, w: box.w - by * 2, h: box.h - by * 2 };
}

/** Lays layers one under another, from the top down or up from the bottom. */
export function stack(items: [layer: Layer | null, gapAbove: number][], anchor: { top: number } | { bottom: number }): Layer[] {
  const present = items.filter((item): item is [Layer, number] => item[0] !== null);
  const height = present.reduce((sum, [layer, gap], i) => sum + layer.box.h + (i ? gap : 0), 0);
  let y = "top" in anchor ? anchor.top : anchor.bottom - height;
  return present.map(([layer, gap], i) => {
    if (i) y += gap;
    const placed = { ...layer, box: { ...layer.box, y } };
    y += layer.box.h;
    return placed;
  });
}

const CENTER: Crop = { x: 0.5, y: 0.4, zoom: 1 };

export function backdrop(
  src: string | null,
  box: Box,
  treatment: Treatment,
  options: { fades?: Fade[]; crop?: Partial<Crop>; dim?: number } = {},
): ArtLayer | null {
  if (!src) return null;
  return {
    type: "art",
    id: "art",
    label: "Background",
    fixed: true,
    box,
    src,
    treatment,
    fades: options.fades,
    dim: options.dim,
    crop: { ...CENTER, ...options.crop },
  };
}

export function poster(src: string | null, box: Box, options: { id?: string; radius?: number; shadow?: boolean } = {}): ArtLayer | null {
  if (!src) return null;
  return {
    type: "art",
    id: options.id ?? "poster",
    label: "Poster",
    box,
    src,
    treatment: "plain",
    crop: { x: 0.5, y: 0.5, zoom: 1 },
    radius: options.radius ?? 14,
    shadow: options.shadow,
  };
}

export function block(id: string, box: Box, color: string, options: Partial<ShapeLayer> = {}): ShapeLayer {
  return { type: "shape", id, label: "Shape", box, color, ...options };
}

export function stars(stage: Stage, rating: number | null, at: { x: number; y: number; w: number; size: number; align?: Align; color?: string }): StarsLayer | TextLayer | null {
  if (!stage.show.rating || rating === null) return null;
  if (stage.rating === "number") {
    const text = say(stage, "{rating} out of 5", { rating: formatRating(rating) });
    return line(stage, text, at, { id: "stars", label: "Rating", size: at.size * 0.77, align: at.align, color: at.color ?? stage.palette.tint, face: stage.strong });
  }
  const outlined = stage.rating === "outlined";
  const w = outlined ? starsWidth(5, at.size) : starsWidth(rating, at.size);
  const slack = at.w - w;
  const x = at.align === "center" ? at.x + slack / 2 : at.align === "right" ? at.x + slack : at.x;
  return {
    type: "stars",
    id: "stars",
    label: "Rating",
    box: { x, y: at.y, w, h: at.size },
    rating,
    outlined,
    color: at.color ?? stage.palette.tint,
  };
}

/** Only earned stars are drawn; a half star is a ½, as Letterboxd members write it. */
export function starsWidth(rating: number, size: number): number {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  return full * size * 1.12 + (half ? size * 0.78 : 0) - (half ? 0 : size * 0.12);
}

export function formatRating(rating: number): string {
  const full = Math.floor(rating);
  return `${full || ""}${rating % 1 >= 0.5 ? "½" : ""}`;
}

export function formatDate(iso: string | null, locale: Locale, style: "short" | "long" = "short"): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: style, year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

export function formatRuntime(minutes: number, locale: Locale): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours}${locale === "id" ? "j" : "h"}`, rest && `${rest}m`].filter(Boolean).join(" ");
}

export function names(stage: Stage, [a, b]: string[]): string {
  return b ? say(stage, "{a} and {b}", { a, b }) : a;
}

export function director(stage: Stage, { entry, details }: FilmSubject): string | null {
  if (details?.directors.length) return names(stage, details.directors);
  return entry.year ? String(entry.year) : null;
}

/** "2019, 2h 13m" */
export function facts({ locale }: Stage, { entry, details }: FilmSubject): string | null {
  return [entry.year, details?.runtime && formatRuntime(details.runtime, locale)].filter(Boolean).join(", ") || null;
}

export function watchedLine(stage: Stage, entry: DiaryEntry): string | null {
  const date = stage.show.date ? formatDate(entry.watchedOn, stage.locale) : null;
  const again = stage.show.rewatch && entry.rewatch;
  if (date) return `${say(stage, again ? "Rewatched" : "Watched")} ${date}`;
  return again ? say(stage, "Rewatch") : null;
}

export function handle(stage: Stage, at: { x: number; y: number; w: number; align?: Align; color?: string; size?: number }) {
  if (!stage.show.handle || !stage.handle) return null;
  return line(stage, `@${stage.handle}`, at, {
    id: "handle",
    label: "Username",
    size: print(stage, at.size ?? 30),
    align: at.align,
    color: at.color ?? stage.palette.dim,
  });
}

export function small(stage: Stage, id: string, label: Message, text: string | null, at: { x: number; y: number; w: number }, options: { size?: number; align?: Align; color?: string; strong?: boolean } = {}) {
  if (!text) return null;
  return line(stage, text, at, {
    id,
    label,
    size: print(stage, options.size ?? 32),
    align: options.align,
    color: options.color ?? stage.palette.ink,
    face: options.strong ? stage.strong : stage.body,
  });
}

interface TitleOptions {
  id?: string;
  label?: Message;
  align?: Align;
  maxLines?: number;
  maxSize?: number;
  color?: string;
  face?: Face;
}

export function title(stage: Stage, text: string, area: Box, options: TitleOptions = {}): TextLayer {
  return headline(stage, text, area, { id: "title", label: "Title", ...options });
}

/** The film's name, in its own lettering when the person chose that. On coloured grounds the lettering turns to one ink. */
export function filmTitle(stage: Stage, text: string, area: Box, options: Omit<TitleOptions, "id" | "label"> & { onColour?: boolean } = {}): TextLayer | ArtLayer {
  const { onColour, ...rest } = options;
  if (!stage.logo) return title(stage, text, area, rest);
  const { src, w, h } = stage.logo;
  const ratio = Math.min(area.w / w, Math.min(area.h, area.w * 0.5) / h);
  return {
    type: "art",
    id: "title",
    label: "Title",
    box: { ...area, h: h * ratio },
    src,
    treatment: "plain",
    crop: { x: 0.5, y: 0.5, zoom: 1 },
    whole: { align: options.align === "center" ? "center" : "left", ink: onColour ? options.color : undefined },
  };
}

/** Facts in outlined pills. Those that do not fit are left out. */
export function chips(stage: Stage, facts: (string | null | undefined)[], at: { x: number; y: number; w: number }, options: { align?: Align; color?: string; size?: number } = {}): Layer[] {
  const size = print(stage, options.size ?? 28);
  const color = options.color ?? stage.palette.ink;
  const [pad, gap, h] = [size * 0.85, size * 0.45, size * 1.95];
  const pills: { text: string; w: number }[] = [];
  let used = 0;
  for (const text of facts) {
    if (!text) continue;
    const w = stage.type.width(text, stage.body, size) + pad * 2;
    if (used + w > at.w) continue;
    pills.push({ text, w });
    used += w + gap;
  }
  let x = at.x + (options.align === "center" ? (at.w - used + gap) / 2 : 0);
  return pills.flatMap(({ text, w }, i) => {
    const left = x;
    x += w + gap;
    return [
      block(`pill-${i}`, { x: left, y: at.y, w, h }, color, { stroke: 2.5, radius: h / 2, alpha: 0.55, label: "Pill" }),
      line(stage, text, { x: left, y: at.y + (h - size * 1.3) / 2, w }, { id: `fact-${i}`, label: "Fact", size, align: "center", color }),
    ];
  });
}

/** Turns a group as one: each layer moves around the shared middle, then turns by the same angle. */
export function turned<L extends Layer | null>(layers: L[], degrees: number, middle: { x: number; y: number }): L[] {
  const angle = (degrees * Math.PI) / 180;
  return layers.map((layer) => {
    if (!layer) return layer;
    const { w, h } = layer.box;
    const [dx, dy] = [layer.box.x + w / 2 - middle.x, layer.box.y + h / 2 - middle.y];
    const x = middle.x + dx * Math.cos(angle) - dy * Math.sin(angle) - w / 2;
    const y = middle.y + dx * Math.sin(angle) + dy * Math.cos(angle) - h / 2;
    return { ...layer, box: { x, y, w, h }, rotate: (layer.rotate ?? 0) + degrees };
  });
}
