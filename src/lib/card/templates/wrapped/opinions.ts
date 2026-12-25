import { posterOf, stillOf, type Gap, type KindId } from "@/lib/film/wrapped";
import { t } from "@/lib/words";
import { passage } from "../../text";
import type { Box, Layer, Stage } from "../../types";
import { block, formatRating, formatRuntime, small, stack, title } from "../parts";
import { base, count, cover, EDGE, FIGURES, figures, foot, full, onPicture, opening, picture, roof, spread, still, timed, vivid, type Show, type WrappedSlide } from "./parts";

/** Every film stands in the column of its rating. */
export function ratings({ w }: Show): WrappedSlide | null {
  if (w.average === null || w.ratings.flat().length < 3) return null;
  const average = count(w.average, 1);
  const usual = w.ratings.reduce((at, group, i) => (group.length > w.ratings[at].length ? i : at), 0);
  const fives = w.ratings[9].length;
  const facts = [
    { value: formatRating((usual + 1) / 2), label: t("your usual mark") },
    { value: count(fives), label: t("got all five stars") },
    w.liked ? { value: count(w.liked), label: t("got your heart") } : null,
  ];
  return {
    id: "ratings",
    name: "Ratings",
    says: [t("{n} stars on average", { n: average }), ...facts.flatMap((fact) => (fact ? `${fact.value} ${fact.label}` : []))].join(". "),
    lit: w.ratings.findLast((group) => group.length > 0)![0],
    seconds: 6,
    build(stage) {
      const { safe, palette } = stage;
      const top = opening(stage, t("How you rated"), t("{n} stars on average", { n: average }), { h: 0.14 });
      const gap = 10;
      const tw = (safe.w - gap * 9) / 10;
      const th = tw * 1.5;
      const floor = base(stage) - FIGURES - 124;
      const room = floor - top.end - 96;
      const peak = w.ratings[usual].length;
      const most = 14;
      // Posters stand clear of each other while there is room, and close ranks when there is not.
      const step = Math.min(th + 8, (room - th) / Math.max(1, Math.min(peak, most) - 1));
      const columns = w.ratings.flatMap((group, i): (Layer | null)[] => {
        const x = safe.x + i * (tw + gap);
        const shown = spread(group, Math.max(1, Math.round((group.length / peak) * Math.min(peak, most))));
        const h = group.length ? th + step * (shown.length - 1) : 0;
        const best = i === usual;
        const label = { x: x - gap, w: tw + gap * 2 };
        const begins = 0.4 + i * 0.1;
        return [
          block(`base-${i}`, { x, y: floor + 12, w: tw, h: 5 }, best ? palette.tint : palette.ink, { alpha: best ? 1 : 0.25, radius: 2, label: "Line", enter: "fade", at: 0.3 }),
          { ...small(stage, `mark-${i}`, "Rating", formatRating((i + 1) / 2), { ...label, y: floor + 30 }, { size: 27, align: "center", strong: best, color: best ? palette.tint : palette.dim })!, enter: "fade", at: 0.3 },
          group.length ? { ...small(stage, `count-${i}`, "Count", count(group.length), { ...label, y: floor - h - 54 }, { size: 27, align: "center", strong: true, color: best ? palette.tint : palette.ink })!, enter: "fade", at: begins + shown.length * 0.09 + 0.35 } : null,
          // From the top of the pile down, so that each poster shows its upper part.
          ...shown.map((film, n) => {
            const place = { x, y: floor - th - n * step, w: tw, h: th };
            return timed(cover(film, place, { id: `film-${i}-${n}`, radius: 10 }), { at: begins + n * 0.09, takes: 0.5 });
          }).reverse(),
        ];
      });
      return [...top.layers, ...columns, ...figures(stage, facts)];
    },
  };
}

/** One line of the reader's own, set large. */
export function words({ w, line }: Show): WrappedSlide | null {
  const quote = w.lines[line % Math.max(1, w.lines.length)];
  if (!quote) return null;
  const written = [t(w.words === 1 ? "{n} word" : "{n} words", { n: count(w.words) }), t(w.reviews === 1 ? "in one review" : "in {n} reviews", { n: count(w.reviews) })];
  return {
    id: "words",
    name: "Your words",
    says: `${written.join(" ")}. ${t("On {film} you wrote: {text}", { film: quote.film.entry.title, text: quote.text })}`,
    lit: quote.film,
    seconds: 6,
    voices: ["book"],
    build(stage) {
      const { safe, palette } = stage;
      const book = { ...stage.faceOf("book"), tracking: 0 };
      const top = opening(stage, t("Your words"), null);
      const mark = title(stage, "“", { x: safe.x - 6, y: top.end + 96, w: 260, h: 150 }, { face: book, maxLines: 1, maxSize: 460, color: palette.tint, id: "quote", label: "Quotation mark" });
      const said = passage(stage, `${quote.text}”`.replace(/([.!?…])”$/, "$1"), { x: safe.x, y: foot(mark) + 10, w: safe.w, h: safe.h * 0.42 }, { id: "said", label: "Your line", face: book, max: 136, min: 64, leading: 1.08 });
      const total = title(stage, written.join(" "), { x: safe.x, y: 0, w: safe.w, h: 100 }, { maxLines: 1, maxSize: 120, id: "written", label: "Words written" });
      return [
        still("art", quote.film, full(stage), { fixed: true, dim: 0.4, fades: [{ edge: "bottom", reach: 0.7, solid: 0.2 }] }),
        ...roof(stage),
        ...top.layers,
        mark,
        said,
        small(stage, "about", "Film", t("You, on {film}", { film: quote.film.entry.title }), { x: safe.x, y: foot(said) + 34, w: safe.w }, { size: 36, color: palette.tint, strong: true }),
        { ...total, box: { ...total.box, y: base(stage) - 6 - total.box.h } },
      ];
    },
  };
}

/** Where the reader and everyone else stand on a line from nothing to five stars. */
function scale(stage: Stage, id: string, { mine, theirs }: Gap, at: { x: number; y: number; w: number }, begins: number): (Layer | null)[] {
  const { palette } = stage;
  const place = (n: number) => at.x + (n / 5) * at.w;
  const [from, to] = [Math.min(mine, theirs), Math.max(mine, theirs)].map(place);
  const label = (key: string, text: string, n: number, y: number, color: string) => {
    const w = 420;
    const left = Math.max(at.x - 6, Math.min(at.x + at.w + 6 - w, place(n) - w / 2));
    const align = left > place(n) - w / 2 ? "left" : left < place(n) - w / 2 ? "right" : "center";
    return { ...small(stage, `${id}-${key}`, "Rating", text, { x: left, y, w }, { size: 33, strong: true, align, color })!, at: begins + 0.7 };
  };
  const dot = (key: string, n: number, r: number, color: string) => block(`${id}-${key}`, { x: place(n) - r, y: at.y - r, w: r * 2, h: r * 2 }, color, { radius: r, label: "Mark", enter: "zoom", at: begins + 0.5 });
  return [
    block(`${id}-line`, { x: at.x, y: at.y - 4, w: at.w, h: 8 }, palette.ink, { alpha: 0.3, radius: 4, label: "Line", at: begins }),
    ...Array.from({ length: 6 }, (_, i) => block(`${id}-tick-${i}`, { x: place(i) - 3, y: at.y - 13, w: 6, h: 26 }, palette.ink, { alpha: 0.4, radius: 3, label: "Line", at: begins })),
    block(`${id}-gap`, { x: from, y: at.y - 7, w: to - from, h: 14 }, palette.tint, { radius: 7, label: "Line", grows: "right", at: begins + 0.4 }),
    dot("everyone", theirs, 17, palette.ink),
    dot("mine", mine, 30, palette.tint),
    label("you", t("You {n}", { n: formatRating(mine) }), mine, at.y - 94, palette.tint),
    label("them", t("Everyone {n}", { n: count(theirs, 1) }), theirs, at.y + 42, palette.ink),
  ];
}

/** The two films on which the reader and everyone else are furthest apart. */
export function against(show: Show): WrappedSlide | null {
  const { w } = show;
  const gaps = [w.above, w.below].filter((gap) => gap !== null);
  if (w.compared < 5 || w.lean === null || !gaps.length) return null;
  const kinder = w.compared - w.harsher;
  const [text, note] =
    Math.abs(w.lean) < 0.2
      ? [t("In step with everyone"), t("Within {n} stars of the average, all told", { n: count(Math.abs(w.lean), 1) })]
      : w.lean < 0
        ? [t("Tougher than everyone"), t("You went below the average on {n} of {total} films", { n: count(w.harsher), total: count(w.compared) })]
        : [t("Kinder than everyone"), t("You went above the average on {n} of {total} films", { n: count(kinder), total: count(w.compared) })];
  return {
    id: "against",
    name: "You and everyone",
    says: `${text}. ${note}. ${gaps.map(({ film, mine, theirs }) => t("{film}: you gave {mine}, everyone {theirs}", { film: film.entry.title, mine, theirs: count(theirs, 1) })).join(". ")}`,
    lit: vivid(show, gaps.map((gap) => gap.film)),
    seconds: 6.5,
    build(stage) {
      const { safe, palette } = stage;
      const top = opening(stage, t("You and everyone else"), text, { h: 0.145 });
      const under = small(stage, "note", "Note", note, { x: safe.x, y: top.end + 24, w: safe.w }, { size: 33 })!;
      const start = foot(under) + 36;
      const gap = 24;
      const h = (base(stage) - start - gap * (gaps.length - 1)) / gaps.length;
      return [
        ...top.layers,
        under,
        ...gaps.flatMap((one, i): (Layer | null)[] => {
          const box = { x: EDGE, y: start + i * (h + gap), w: stage.w - EDGE * 2, h };
          const at = 0.5 + i * 0.7;
          const text = { x: safe.x + 10, w: safe.w - 20 };
          const axis = foot({ box }) - 104;
          return [
            block(`card-${i}`, box, palette.ink, { radius: 52, alpha: 0.07, label: "Card", enter: i ? "right" : "left", at, takes: 0.8 }),
            still(`still-${i}`, one.film, { ...box, h: h * 0.66 }, { radius: 52, crop: { x: 0.5, y: 0.2, zoom: 1 }, melts: true, fades: [{ edge: "bottom", reach: 0.72 }], enter: i ? "right" : "left", at, takes: 0.8 }),
            ...stack([
              [onPicture(stage, `kind-${i}`, t(one.mine > one.theirs ? "You liked it more" : "You liked it less"), { ...text, y: 0 }), 0],
              [title(stage, one.film.entry.title, { ...text, y: 0, h: 88 }, { maxLines: 1, maxSize: 124, id: `title-${i}` }), 12],
            ], { bottom: axis - 116 }).map((layer) => ({ ...layer, at: at + 0.4 })),
            ...scale(stage, `scale-${i}`, one, { ...text, y: axis }, at + 0.5),
          ];
        }),
      ];
    },
  };
}

/** Rated by more people than this, a film is no secret. */
const SECRET = 200_000;

/** The least known of the films the reader loved, seen through a cut stone. */
export function gem({ w }: Show): WrappedSlide | null {
  const film = w.gem;
  const known = film?.details?.facts?.ratings;
  if (!film || !known || known > SECRET) return null;
  const rating = film.entry.rating!;
  const note = t("Only {n} people have rated it", { n: count(known) });
  return {
    id: "gem",
    name: "Hidden gem",
    says: `${t("Your hidden gem: {film}", { film: film.entry.title })}. ${note}. ${t("You gave it {rating} stars", { rating })}`,
    lit: film,
    seconds: 5.5,
    build(stage) {
      const { palette } = stage;
      const top = opening(stage, t("Your hidden gem"), film.entry.title, { h: 0.13, size: 230 });
      const w = stage.w - EDGE * 2;
      const screen = { x: EDGE, y: top.end + 48, w, h: (w * 9) / 16 };
      const floor = base(stage) - FIGURES - 34;
      const everyone = film.details?.facts?.average;
      return [
        ...top.layers,
        still("screen", film, screen, { radius: 14, rim: 0.42, enter: "fade", at: 0.35, takes: 0.5, label: "Film" }),
        {
          type: "seats", id: "seats", label: "Seats", box: { x: 0, y: foot({ box: screen }) - 6, w: stage.w, h: floor - foot({ box: screen }) + 6 }, fixed: true,
          rows: 5, taken: 2, color: palette.tint, light: palette.ink, lit: { from: 0.4, takes: 0.8, taken: 1.5 },
        },
        ...figures(stage, [
          { value: count(known), label: t("ratings in all") },
          { value: t(rating === 1 ? "{n} star" : "{n} stars", { n: formatRating(rating) }), label: t("from you") },
          everyone ? { value: count(everyone, 1), label: t("from everyone") } : null,
        ], 1.6),
      ];
    },
  };
}

/** Four films at the far ends of the year. */
export function extremes({ w }: Show): WrappedSlide | null {
  const { longest, shortest, lowest, again, crowd } = w;
  const [long, short] = [longest?.details?.runtime, shortest?.details?.runtime];
  const people = crowd?.details?.facts?.ratings;
  const tiles = [
    longest && long ? { label: t("Longest"), value: formatRuntime(long), film: longest } : null,
    lowest ? { label: t("Lowest rated"), value: t(lowest.entry.rating! <= 1 ? "{n} star" : "{n} stars", { n: formatRating(lowest.entry.rating!) }), film: lowest } : null,
    again ? { label: t("Most rewatched"), value: t("{n} times", { n: count(again.times) }), film: again.film } : crowd && people ? { label: t("Biggest crowd"), value: t("{n} ratings", { n: new Intl.NumberFormat("en", { notation: "compact", maximumSignificantDigits: 2 }).format(people) }), film: crowd } : null,
    shortest && short && short !== long ? { label: t("Shortest"), value: formatRuntime(short), film: shortest } : null,
  ].filter((tile) => tile !== null);
  if (tiles.length < 4) return null;
  // One film can hold two records. The second time, another picture of it stands in.
  const pictures = tiles.map(({ film }, i) => (tiles.findIndex((tile) => tile.film === film) < i ? (film.details?.backdrops.find((src) => src !== stillOf(film)) ?? posterOf(film)) : stillOf(film)));
  return {
    id: "extremes",
    name: "Extremes",
    says: tiles.map(({ label, value, film }) => `${label}: ${film.entry.title}, ${value}`).join(". "),
    lit: tiles[2].film,
    seconds: 5.5,
    build(stage) {
      const top = opening(stage, t("Your extremes"), t("From {short} to {long}", { short: formatRuntime(short!), long: formatRuntime(long!) }), { h: 0.13 });
      const gap = 20;
      const start = top.end + 48;
      const room = base(stage) - start - gap;
      const w1 = (stage.w - EDGE * 2 - gap) / 2;
      const [tall, low] = [room * 0.55, room * 0.45];
      const boxes: Box[] = [
        { x: EDGE, y: start, w: w1, h: tall },
        { x: EDGE + w1 + gap, y: start, w: w1, h: low },
        { x: EDGE, y: start + tall + gap, w: w1, h: low },
        { x: EDGE + w1 + gap, y: start + low + gap, w: w1, h: tall },
      ];
      return [
        ...top.layers,
        ...tiles.flatMap(({ label, value, film }, i): (Layer | null)[] => {
          const box = boxes[i];
          const at = 0.35 + i * 0.22;
          const text = { x: box.x + 32, w: box.w - 64 };
          return [
            block(`card-${i}`, box, stage.palette.ink, { radius: 48, alpha: 0.07, label: "Card", enter: "zoom", at, takes: 0.7 }),
            picture(`tile-${i}`, pictures[i], { ...box, h: box.h * 0.86 }, { radius: 48, crop: { x: 0.5, y: 0.3, zoom: 1 }, melts: true, fades: [{ edge: "bottom", reach: 0.7, solid: 0.08 }], enter: "zoom", at, takes: 0.7 }),
            ...stack([
              [onPicture(stage, `label-${i}`, label, { ...text, y: 0 }, 29), 0],
              [title(stage, value, { ...text, y: 0, h: 88 }, { maxLines: 1, maxSize: 124, id: `value-${i}`, label: "Value", color: stage.palette.tint }), 12],
              [passage(stage, film.entry.title, { ...text, y: 0, h: 84 }, { id: `film-${i}`, label: "Film", max: 32, min: 30, leading: 1.22 }), 14],
            ], { bottom: foot({ box }) - 28 }).map((layer) => ({ ...layer, at: at + 0.35 })),
          ];
        }),
      ];
    },
  };
}

export const KINDS: Record<KindId, string> = {
  traveller: "The Time Traveller",
  globetrotter: "The Globetrotter",
  premiere: "The First-Nighter",
  loyal: "The Loyalist",
  marathon: "The Marathoner",
  critic: "The Tough Critic",
  heart: "The Big Heart",
  hunter: "The Treasure Hunter",
};

const REASONS: Record<KindId, string> = {
  traveller: "{n} of your {total} films are older than 25 years.",
  globetrotter: "Your films spoke {n} languages.",
  premiere: "{n} of your {total} films came out this very year.",
  loyal: "You went back to films you knew {n} times.",
  marathon: "Up to {n} films, one straight after the other.",
  critic: "You scored {n} of {total} films lower than everyone else did.",
  heart: "You scored {n} of {total} films higher than everyone else did.",
  hunter: "{n} of your {total} films are known to only a few thousand people.",
};

/** A card to collect: what kind of viewer the year made of the reader, and the films that prove it. */
export function kind({ w }: Show): WrappedSlide | null {
  const type = w.kind;
  if (!type) return null;
  const total = type.id === "critic" || type.id === "heart" ? w.compared : w.films.length;
  const reason = t(REASONS[type.id], { n: count(type.n), total: count(total) });
  const proof = [...new Set(type.films)].filter(posterOf).slice(0, 5);
  return {
    id: "kind",
    name: "Your type",
    says: `${t(KINDS[type.id])}. ${reason}`,
    lit: proof[0] ?? w.films[0],
    seconds: 6,
    build(stage) {
      const { safe, palette } = stage;
      const card = { x: 54, y: safe.y - 10, w: stage.w - 108, h: base(stage) + 14 - safe.y };
      const pad = 30;
      const inside = { x: card.x + pad, w: card.w - pad * 2 };
      const window = { ...inside, y: card.y + pad, h: card.h * 0.375 };
      const [gap, across] = [18, 5];
      const tw = (inside.w - 24 - gap * (across - 1)) / across;
      const text = { x: inside.x + 12, w: inside.w - 24 };
      const row = foot({ box: card }) - pad - 12 - tw * 1.5;
      return [
        block("card", card, palette.tint, { radius: 72, label: "Card" }),
        still("still", proof[0] ?? null, window, { radius: 46, treatment: "tinted", crop: { x: 0.5, y: 0.3, zoom: 1 } }),
        onPicture(stage, "kicker", t("Your type"), { x: window.x + 34, y: window.y + 28, w: window.w }),
        ...stack([
          [title(stage, t(KINDS[type.id]), { ...text, y: 0, h: 290 }, { maxLines: 2, maxSize: 330, color: palette.onTint, id: "name", label: "Type" }), 0],
          [passage(stage, reason, { ...text, y: 0, h: 120 }, { id: "reason", label: "Reason", max: 40, min: 32, color: palette.onTint, face: stage.strong }), 28],
        ], { top: foot({ box: window }) + 42 }),
        ...proof.map((film, i) => cover(film, { x: text.x + i * (tw + gap), y: row, w: tw, h: tw * 1.5 }, { id: `proof-${i}`, radius: 16 })),
      ];
    },
  };
}
