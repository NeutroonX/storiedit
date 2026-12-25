import { posterOf, stillOf } from "@/lib/film/wrapped";
import { t } from "@/lib/words";
import { tone } from "../../made/pen";
import { markWidth } from "../../marks";
import { WATERMARK } from "../../style";
import { line, passage } from "../../text";
import type { Box, Layer } from "../../types";
import { block, formatDate, small, stack, stars, title } from "../parts";
import { KINDS } from "./opinions";
import { base, called, count, cover, day, EDGE, films, foot, listed, picture, roof, still, timed, tintOf, walkers, type Show, type WrappedSlide } from "./parts";

/** The film of the year, large, and the four behind it. */
export function topFive({ w }: Show): WrappedSlide | null {
  const [first, ...rest] = w.top;
  if (!first) return null;
  return {
    id: "top",
    name: "Top films",
    says: `${t("Your film of the year: {film}", { film: first.entry.title })}. ${rest.map(({ entry }, i) => `${i + 2}. ${entry.title}`).join(". ")}`,
    lit: first,
    seconds: 6.5,
    build(stage) {
      const { safe, palette } = stage;
      const big = { ...stage.faceOf("poster"), tracking: -0.03 };
      const floor = base(stage);
      const cell = safe.w / 4;
      const tw = cell * 0.76;
      // Without a second film, the first one has the slide to itself.
      const room = rest.length ? floor - tw * 1.5 - 60 : floor;
      const about = stack([
        [title(stage, first.entry.title, { x: safe.x, y: 0, w: safe.w, h: 176 }, { maxLines: 2, maxSize: 200 }), 0],
        [stars(stage, first.entry.rating, { x: safe.x, y: 0, w: safe.w, size: 48 }), 30],
      ], { bottom: room });
      const ph = about[0].box.y - 48 - safe.y;
      const front: Box = { x: safe.x + safe.w - ph / 1.5, y: safe.y, w: ph / 1.5, h: ph };
      const one = title(stage, "1", { x: safe.x - 10, y: 0, w: front.x - safe.x - 30, h: ph - 84 }, { face: big, maxLines: 1, maxSize: 1100, color: palette.tint, id: "one", label: "Rank" });
      const seen = small(stage, "seen", "Date", formatDate(first.entry.watchedOn, "long"), { x: safe.x + safe.w / 2, y: 0, w: safe.w / 2 }, { size: 30, align: "right", color: palette.dim })!;
      return [
        still("art", first, { x: 0, y: 0, w: stage.w, h: stage.h * 0.62 }, { fixed: true, dim: 0.35, fades: [{ edge: "bottom", reach: 0.8, solid: 0.05 }] }),
        ...roof(stage),
        small(stage, "kicker", "Heading", t("Your film of the year"), { ...safe, w: front.x - safe.x - 16 }, { size: 32, strong: true }),
        { ...one, box: { ...one.box, y: foot({ box: front }) - one.box.h }, enter: "left", at: 0.3, takes: 0.9 },
        timed(cover(first, front, { radius: 30, shadow: true }), { enter: "right", at: 0.5, takes: 0.9 }),
        ...about.map((layer, i) => ({ ...layer, at: 1 + i * 0.15 })),
        { ...seen, box: { ...seen.box, y: room - 24 - seen.box.h / 2 }, at: 1.2 },
        ...rest.flatMap((film, i): (Layer | null)[] => {
          const x = safe.x + i * cell;
          const box = { x: x + cell - tw, y: floor - tw * 1.5, w: tw, h: tw * 1.5 };
          const number = title(stage, String(i + 2), { x: x - 4, y: 0, w: 130, h: 170 }, { face: big, maxLines: 1, maxSize: 260, id: `rank-${i}`, label: "Rank", color: palette.tint });
          const at = 1.7 + i * 0.18;
          return [
            timed(cover(film, box, { id: `poster-${i}`, radius: 16 }), { at }),
            { ...number, box: { ...number.box, y: floor - number.box.h + 2 }, shadow: true, at: at + 0.1 },
          ];
        }),
      ];
    },
  };
}

const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
/** The year as it is said, which makes a better title than its digits. */
const spoken = (year: number) => `Twenty ${[TENS[Math.floor((year % 100) / 10)], ONES[year % 10]].filter(Boolean).join("-")}`;

/** The year as a film of its own, with its cast and credits. */
export function yearPoster({ w, who }: Show): WrappedSlide | null {
  const art = w.top.filter(stillOf).slice(0, 2);
  if (!art.length) return null;
  const hours = Math.round(w.minutes / 60);
  const cast = w.actors.filter((one) => one.count > 1).slice(0, 3).map((one) => one.name);
  const made = w.directors[0]?.count > 1 ? w.directors[0].name : null;
  const tagline = [films(w.seen.length), hours ? t("{n} hours", { n: count(hours) }) : null, t("one seat")].filter(Boolean).join(". ").replace(/. one seat$/, ". One seat.");
  const credits = [
    t("Storied IT presents"),
    called(who) && t("a {name} picture", { name: called(who)! }),
    cast.length ? t("starring {names}", { names: listed(cast) }) : null,
    made ? t("directed by {name}", { name: made }) : null,
    w.countries.length ? t("filmed in {places}", { places: listed(w.countries.slice(0, 3).map((one) => one.name)) }) : null,
    w.languages.length > 1 ? t("spoken in {n} languages", { n: count(w.languages.length) }) : null,
    hours ? t("running time {n} hours", { n: count(hours) }) : null,
  ].filter(Boolean).join("   ");
  return {
    id: "poster",
    name: "Poster",
    says: `${spoken(w.year)}. ${tagline} ${credits}`,
    lit: art[0],
    seconds: 6,
    build(stage) {
      const { safe, palette } = stage;
      const narrow = { ...stage.faceOf("poster"), weight: 400, tracking: 0.02, leading: 1.3 };
      const slot = stage.h * (art.length > 1 ? 0.42 : 0.7);
      const billing = passage(stage, credits.toLocaleUpperCase(), { x: safe.x, y: 0, w: safe.w, h: 190 }, { id: "billing", label: "Credits", face: narrow, max: 40, min: 26, leading: 1.42, align: "center", color: palette.dim });
      const heading = title(stage, spoken(w.year), { x: safe.x, y: 0, w: safe.w, h: 420 }, { maxLines: 2, maxSize: 520, align: "center", color: palette.ink });
      return [
        ...art.map((film, i) => still(`art-${i}`, film, { x: 0, y: i * slot * 0.62 - 10, w: stage.w, h: slot + 10 }, {
          fixed: true, treatment: "tinted", crop: { x: 0.5, y: 0.3, zoom: 1 }, enter: "fade", at: 0.1 + i * 0.6, takes: 1, melts: true,
          fades: [{ edge: "bottom", reach: 0.45 }, ...(i ? [{ edge: "top" as const, reach: 0.42 }] : [])],
        })),
        ...roof(stage),
        cast.length ? { ...line(stage, cast.join("      ").toLocaleUpperCase(), { x: safe.x, y: safe.y + 6, w: safe.w }, { id: "cast", label: "Cast", size: 40, face: narrow, align: "center" }), shadow: true, at: 1.6 } : null,
        ...stack([
          [passage(stage, tagline, { x: safe.x, y: 0, w: safe.w, h: 60 }, { id: "tagline", label: "Tagline", max: 40, min: 28, align: "center" }), 0],
          [heading, 34],
          [billing, 46],
          [small(stage, "foot", "Line", t("Now playing, for one year only"), { x: safe.x, y: 0, w: safe.w }, { size: 28, strong: true, align: "center", color: palette.tint }), 26],
        ], { bottom: base(stage) }).map((layer, i) => ({ ...layer, at: 1.8 + i * 0.22 })),
      ];
    },
  };
}

/** Every film rolls past, in the order it was seen. */
export function credits({ w, who }: Show): WrappedSlide {
  const n = w.seen.length;
  return {
    id: "credits",
    name: "End credits",
    says: `${t("In order of appearance")}: ${w.seen.map(({ entry }) => entry.title).join(", ")}`,
    lit: w.seen.at(-1)!,
    seconds: Math.min(16, 6 + n * 0.14),
    build(stage) {
      const { safe, palette } = stage;
      const size = n > 60 ? 30 : 36;
      const pitch = size * 1.95;
      const gutter = 34;
      const left = 230;
      const face = stage.strong;
      const rows = w.seen.flatMap(({ entry }, i): Layer[] => {
        const y = i * pitch;
        return [
          line(stage, day(entry.watchedOn!, "short"), { x: safe.x, y, w: left }, { id: `date-${i}`, label: "Date", size, align: "right", color: palette.dim }),
          line(stage, entry.title, { x: safe.x + left + gutter, y, w: safe.w - left - gutter }, { id: `film-${i}`, label: "Film", size, face }),
        ];
      });
      const end = n * pitch;
      const roll: Layer[] = [
        title(stage, t("In order of appearance"), { x: safe.x, y: -330, w: safe.w, h: 200 }, { maxLines: 2, maxSize: 150, align: "center", color: palette.tint, id: "head", label: "Headline" }),
        ...rows,
        title(stage, t("Watched by {name}", { name: called(who) ?? t("you") }), { x: safe.x, y: end + 150, w: safe.w, h: 150 }, { maxLines: 2, maxSize: 120, align: "center", color: palette.tint, id: "end", label: "Last line" }),
      ];
      // The roll begins under the first screen and leaves its last line standing in the middle.
      const [from, to] = [stage.h * 0.62 + 330, stage.h * 0.5 - end - 200];
      const middle = (from + to) / 2;
      return [
        ...roll.map((layer) => ({ ...layer, box: { ...layer.box, y: layer.box.y + middle }, fixed: true, drift: { y: to - from } })),
        block("top", { x: 0, y: 0, w: stage.w, h: safe.y - 24 }, palette.ground, { fixed: true, label: "Shade" }),
        block("edge", { x: 0, y: safe.y - 25, w: stage.w, h: 190 }, palette.ground, { fixed: true, veil: { from: 1, to: 0 }, label: "Shade" }),
        block("shade", { x: 0, y: stage.h * 0.76, w: stage.w, h: stage.h * 0.13 }, palette.ground, { fixed: true, veil: { from: 0, to: 1 }, label: "Shade" }),
        block("floor", { x: 0, y: stage.h * 0.885, w: stage.w, h: stage.h * 0.115 }, palette.ground, { fixed: true, label: "Shade" }),
      ];
    },
  };
}

/** The whole year on one card, tile by tile. */
export function summary(show: Show): WrappedSlide {
  const { w, site } = show;
  const hours = Math.round(w.minutes / 60);
  const numbers = [
    [count(w.seen.length), t(w.seen.length === 1 ? "film" : "films")],
    hours ? [count(hours), t("hours")] : [count(w.words), t("words written")],
    w.average === null ? [count(w.liked), t("liked")] : [count(w.average, 1), t("stars on average")],
    w.countries.length ? [count(w.countries.length), t(w.countries.length === 1 ? "country" : "countries")] : [count(w.days.size), t("days with a film")],
  ];
  const facts = [
    w.genres[0] && [t("Genre"), w.genres[0].name],
    w.directors[0]?.count > 1 && [t("Director"), w.directors[0].name],
    w.actors[0]?.count > 1 && [t("Actor"), w.actors[0].name],
    w.kind && [t("Type"), t(KINDS[w.kind.id]).replace(/^The /, "")],
  ].filter((fact) => Array.isArray(fact));
  return {
    id: "summary",
    name: "Summary",
    says: [t("{year} in film", { year: w.year }), ...numbers.map((number) => number.join(" ")), ...facts.map((fact) => fact.join(": "))].join(". "),
    lit: w.top[0] ?? w.films[0],
    signed: t("Make yours at {site}", { site }),
    seconds: 7,
    build(stage) {
      const { safe, palette } = stage;
      const gap = 16;
      const glass = tone(palette.tint, 0.235, 0.16);
      const unit = (stage.w - EDGE * 2 - gap * 3) / 4;
      const x = (column: number) => EDGE + column * (unit + gap);
      const wide = (columns: number) => unit * columns + gap * (columns - 1);
      const row = 204;
      const start = safe.y - 10;
      const [first, ...rest] = w.top;
      const tile = (id: string, box: Box, color = glass) => block(id, box, color, { radius: 40, label: "Tile" });
      const centred = (box: Box, layers: Layer[]) => layers.map((layer, _, all) => ({ ...layer, box: { ...layer.box, y: box.y + (box.h - foot(all.at(-1)!)) / 2 + layer.box.y } }));
      const year = { x: x(2), y: start, w: wide(2), h: row };
      const front = { x: x(0), y: start, w: wide(2), h: row * 3 + gap * 2 };
      const strip = { x: x(0), y: foot({ box: front }) + gap, w: wide(4), h: 158 };
      const posters = foot({ box: strip }) + gap;
      const cell = 118;
      const pairs = Math.ceil(facts.length / 2);
      const tall = base(stage) + 10 - posters - pairs * (cell + gap);
      const jan = Date.UTC(w.year, 0, 1);
      const lead = (new Date(jan).getUTCDay() + 6) % 7;
      const length = Math.round((Date.UTC(w.year + 1, 0, 1) - jan) / 86_400_000);
      const weeks = Math.ceil((lead + length) / 7);
      const pitch = (strip.w - 56) / weeks;
      const top = strip.y + (strip.h - pitch * 7) / 2;
      const lights = Array.from({ length }, (_, i): Layer => {
        const watched = w.days.get(new Date(jan + i * 86_400_000).toISOString().slice(0, 10));
        const size = watched ? pitch * 0.92 : pitch * 0.62;
        const [cx, cy] = [strip.x + 28 + (Math.floor((lead + i) / 7) + 0.5) * pitch, top + (((lead + i) % 7) + 0.5) * pitch];
        return block(`day-${i}`, { x: cx - size / 2, y: cy - size / 2, w: size, h: size }, watched ? tintOf(show, watched[0]) : palette.ink, { radius: size * 0.3, alpha: watched ? 1 : 0.14, label: "Day", enter: "fade", at: 0.7 + (i / length) * 0.9, takes: 0.4 });
      });
      return [
        picture("cover", posterOf(first ?? w.films[0]), front, { radius: 44, crop: { x: 0.5, y: 0.4, zoom: 1 }, rim: 0.15 }),
        tile("year-tile", year, palette.tint),
        walkers(stage, "year", String(w.year), { ...year, y: year.y + 15, h: year.h - 32 }, { ink: palette.onTint, far: tone(palette.tint, 0.5, 0.8), boots: palette.onTint, sole: palette.onTint, fixed: false }),
        ...numbers.flatMap(([value, label], i): (Layer | null)[] => {
          const box = { x: x(2 + (i % 2)), y: start + (1 + Math.floor(i / 2)) * (row + gap), w: unit, h: row };
          return [
            tile(`figure-tile-${i}`, box),
            ...centred(box, stack([
              [title(stage, value, { x: box.x + 18, y: 0, w: box.w - 36, h: 94 }, { maxLines: 1, maxSize: 190, align: "center", color: palette.tint, id: `figure-${i}`, label: "Figure" }), 0],
              [small(stage, `unit-${i}`, "Unit", label, { x: box.x + 8, y: 0, w: box.w - 16 }, { size: 22, align: "center" }), 16],
            ], { top: 0 })),
          ];
        }),
        tile("strip", strip),
        ...lights,
        ...rest.map((film, i) => timed(cover(film, { x: x(i), y: posters, w: unit, h: tall }, { id: `poster-${i}`, radius: 34 }), { at: 0.9 + i * 0.08 })),
        ...facts.flatMap(([label, value], i): (Layer | null)[] => {
          // An odd one out takes the whole row.
          const alone = i === facts.length - 1 && i % 2 === 0;
          const box = { x: x((i % 2) * 2), y: posters + tall + gap + Math.floor(i / 2) * (cell + gap), w: wide(alone ? 4 : 2), h: cell };
          return [
            tile(`fact-tile-${i}`, box),
            ...centred(box, stack([
              [small(stage, `label-${i}`, "Label", label, { x: box.x + 30, y: 0, w: box.w - 60 }, { size: 22, color: palette.dim }), 0],
              [title(stage, value, { x: box.x + 30, y: 0, w: box.w - 60, h: 48 }, { maxLines: 1, maxSize: 70, id: `value-${i}`, label: "Value" }), 8],
            ], { top: 0 })),
          ].map((layer) => ({ ...layer, at: 1.2 + i * 0.08 }));
        }),
      ];
    },
  };
}

/** The last seconds of the film: who made it and where others get their own. It stands in no list of slides and carries the mark itself, large. */
export function closing({ w, site }: Show): WrappedSlide {
  return {
    id: "closing",
    name: "Closing card",
    says: t("Make yours at {site}", { site }),
    lit: w.top[0] ?? w.films[0],
    seconds: 4.5,
    build(stage) {
      const { safe, palette } = stage;
      const [logo, source, strip] = [250, 38, 400];
      const middle = stage.w / 2;
      const wide = markWidth("storied", logo);
      const credit = { w: markWidth("letterboxd", source), y: safe.y + safe.h - 60 };
      const from = small(stage, "from", "Source", t("Films from"), { x: safe.x, y: 0, w: safe.w }, { size: 32, color: palette.dim })!;
      const said = stage.type.width(from.lines[0].text, from.face, from.size);
      const left = middle - (said + 20 + credit.w) / 2;
      const walk = { x: 0, y: safe.y + 740, w: stage.w, h: credit.y - 60 - safe.y - 740 };
      return [
        { type: "mark", id: "mark", label: "Watermark", mark: "storied", box: { x: middle - wide / 2, y: safe.y + 40, w: wide, h: logo }, fixed: true, enter: "zoom", at: 0.1, takes: 0.7 },
        ...stack([
          [title(stage, "Storied IT", { x: safe.x, y: 0, w: safe.w, h: 150 }, { face: { ...stage.faceOf("system"), tracking: -0.04 }, maxLines: 1, maxSize: 190, align: "center", color: "#ffffff", id: WATERMARK, label: "Watermark" }), 0],
          [small(stage, "make", "Line", t("See your own year in film"), { x: safe.x, y: 0, w: safe.w }, { size: 42, align: "center", color: palette.ink }), 44],
          [small(stage, "site", "Address", site, { x: safe.x, y: 0, w: safe.w }, { size: 50, strong: true, align: "center", color: palette.tint }), 18],
        ], { top: safe.y + 40 + logo + 56 }).map((layer, i) => ({ ...layer, at: 0.35 + i * 0.18 })),
        walkers(stage, "year", String(w.year), walk, {
          pad: safe.x + 60, enter: "fade", at: 0, takes: 0.3, enters: 0, from: stage.w * 0.5,
          strip: { h: Math.min(strip, walk.h * 0.45), pictures: w.films.flatMap((film) => posterOf(film) ?? []).slice(0, 24), color: tone(palette.tint, 0.25, 0.5), hole: palette.ground },
        }),
        { ...from, box: { ...from.box, x: left, w: said + 4, y: credit.y + source / 2 - from.box.h / 2 }, fixed: true },
        { type: "mark", id: "source", label: "Source", mark: "letterboxd", box: { x: left + said + 20, y: credit.y, w: credit.w, h: source }, fixed: true },
      ];
    },
  };
}
