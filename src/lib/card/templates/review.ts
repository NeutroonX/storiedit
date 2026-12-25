import { t } from "@/lib/words";
import { fromHex, oklchToRgb, rgbToOklch, toHex } from "../color";
import { headline, passage, type Align } from "../text";
import type { Box, FilmSubject, Layer, Stage, TextLayer } from "../types";
import {
  backdrop, block, filmTitle, formatRating, handle, insetBox, isTall, isWide, names, poster, small, stack, stars, watchedLine,
} from "./parts";

/** The film, the score and what was said about it, on one card. All of them hold up without a review too. */
type ReviewTemplate = (stage: Stage, film: FilmSubject) => (Layer | null)[];

const full = (stage: Stage): Box => ({ x: 0, y: 0, w: stage.w, h: stage.h });
const PAPER = "#f3eee3";
const PRINT = "#15120e";
const PRINT_DIM = "#5f584c";
const SLATE = "#14181c";

/** Something that takes what height the rest of its column leaves it. */
type Filling = (room: number) => Layer | null;
type Item = [item: Layer | null | Filling, gapAbove: number];

/** A column in which the words are set as large as the space around them allows. */
function column(items: Item[], area: { y: number; h: number }, anchor: "top" | "middle" | "bottom"): Layer[] {
  const taken = items.reduce((sum, [item, gap]) => sum + (typeof item === "function" ? gap : item ? item.box.h + gap : 0), 0);
  const placed = items.map(([item, gap]): [Layer | null, number] => [typeof item === "function" ? item(area.h - taken) : item, gap]);
  if (anchor === "bottom") return stack(placed, { bottom: area.y + area.h });
  const layers = stack(placed, { top: area.y });
  const last = layers.at(-1);
  if (anchor === "top" || !last) return layers;
  const down = (area.y + area.h - last.box.y - last.box.h) / 2;
  return layers.map((layer) => ({ ...layer, box: { ...layer.box, y: layer.box.y + down } }));
}

/** Words edited on the card itself come back with the marks they were shown in. */
const quoted = (words: string) => (words.startsWith("“") ? words : `“${words.replace(/”$/, "")}”`);

/** The film's colour, deep enough for white print to stand on. */
function wash(stage: Stage): string {
  const { l, c, h } = rgbToOklch(fromHex(stage.palette.tint));
  return toHex(oklchToRgb({ l: Math.min(l, 0.58), c, h }));
}

interface Said {
  align?: Align;
  color?: string;
  max?: number;
  /** No taller than this, however much room there is. */
  most?: number;
  strong?: boolean;
  /** Without quotation marks, where the layout draws one itself. */
  bare?: boolean;
}

/** The review in quotation marks, or the film's own tagline when nothing was written. */
function said(stage: Stage, film: FilmSubject, at: { x: number; w: number }, options: Said = {}): Filling {
  const { align, color, max = 54, most = Infinity, strong, bare } = options;
  const own = stage.words.quote;
  const words = (own?.text ?? film.quote)?.trim();
  const text = words ? (bare ? words.replace(/^“|”$/g, "") : quoted(words)) : (film.details?.tagline ?? undefined);
  // What the person typed gets its quotation marks as well.
  const speaking = words && own?.text !== undefined ? { ...stage, words: { ...stage.words, quote: { ...own, text } } } : stage;
  // A long review needs every bit of room, in print that is still read on a phone. It is hard to read centred.
  const long = (text?.length ?? 0) > 320;
  const min = 24;
  return (room) => {
    if (!stage.show.review || !text || (own?.text !== undefined && !words) || room < min * 1.4) return null;
    return passage(speaking, text, { x: at.x, y: 0, w: at.w, h: long ? room : Math.min(room, most) }, {
      id: words ? "quote" : "tagline", label: words ? "Quote" : "Tagline", max: Math.round(max * (isTall(stage) ? 1.12 : 1)), min, leading: 1.36, align: long ? "left" : align, color, face: strong ? stage.strong : stage.body,
    });
  };
}

const year = (stage: Stage, film: FilmSubject) => (stage.show.credits && film.entry.year ? String(film.entry.year) : null);

function directed(stage: Stage, film: FilmSubject): string | null {
  const by = film.details?.directors;
  return stage.show.credits && by?.length ? t("Directed by {names}", { names: names(by) }) : null;
}

const yearAndDirector = (stage: Stage, film: FilmSubject) => [year(stage, film), directed(stage, film)].filter(Boolean).join("  ·  ") || null;

/** A column for reading: the whole width, or part of it on a wide card. */
const measure = ({ safe, ...stage }: Stage, share = 0.6) => ({ x: safe.x, w: isWide({ safe, ...stage }) ? safe.w * share : safe.w });

const middle = (stage: Stage, share: number) => {
  const w = stage.safe.w * share;
  return { x: stage.safe.x + (stage.safe.w - w) / 2, w };
};

const still = (film: FilmSubject) => film.still ?? film.poster;

/** Nothing but what was said, on the film's picture. */
export const justReview: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const at = { ...middle(stage, isWide(stage) ? 0.7 : 0.94), y: 0 };
  const foot = column(
    [
      [stars(stage, film.entry.rating, { ...at, size: 44, align: "center" }), 0],
      [small(stage, "film", "Film", [film.entry.title, year(stage, film)].filter(Boolean).join(", "), at, { align: "center", strong: true }), 20],
      [handle(stage, { ...at, align: "center", color: palette.ink, size: 28 }), 2],
    ],
    safe,
    "bottom",
  );
  const area = { y: safe.y, h: foot[0].box.y - 56 - safe.y };
  return [
    backdrop(still(film), full(stage), "plain", { dim: 0.5, fades: [{ edge: "bottom", reach: 0.4 }] }),
    ...column([[said(stage, film, at, { align: "center", max: 84, strong: true }), 0]], area, "middle"),
    ...foot,
  ];
};

/** The poster hanging in front of the film's picture, with the review under it. It gives way to a long one. */
export const floating: ReviewTemplate = (stage, film) => {
  // A wide card has no height to hang it in.
  if (isWide(stage)) return beside(stage, film);
  const { safe, palette } = stage;
  const tall = isTall(stage);
  const at = { ...middle(stage, 0.92), y: 0 };
  const gap = film.poster ? (tall ? 64 : 36) : 0;
  const least = film.poster ? safe.h * (tall ? 0.2 : 0.24) : 0;
  const words = column(
    [
      [filmTitle(stage, film.entry.title, { ...at, h: stage.h * 0.1 }, { align: "center", maxLines: 2, maxSize: 110 }), 0],
      [small(stage, "facts", "Year and director", yearAndDirector(stage, film), at, { align: "center" }), 22],
      [stars(stage, film.entry.rating, { ...at, size: tall ? 54 : 44, align: "center" }), tall ? 26 : 18],
      [said(stage, film, at, { align: "center", max: tall ? 48 : 40, most: stage.h * 0.3 }), tall ? 36 : 24],
      [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { align: "center", size: 26 }), tall ? 36 : 22],
      [handle(stage, { ...at, align: "center", color: palette.ink, size: 26 }), 2],
    ],
    { y: 0, h: safe.h - least - gap },
    "top",
  );
  const last = words[words.length - 1].box;
  const h = film.poster ? Math.min(safe.h * (tall ? 0.52 : 0.5), safe.h - gap - last.y - last.h) : 0;
  const top = safe.y + (safe.h - h - gap - last.y - last.h) / 2;
  return [
    backdrop(still(film), full(stage), film.still ? "plain" : "soft", { dim: 0.46, fades: [{ edge: "bottom", reach: 0.6 }] }),
    poster(film.poster, { x: (stage.w - h / 1.5) / 2, y: top, w: h / 1.5, h }, { radius: 22, shadow: true }),
    ...words.map((layer) => ({ ...layer, box: { ...layer.box, y: layer.box.y + top + h + gap } })),
  ];
};

/** Words first, then the film, all centred over the foot of the still. */
export const classic: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const at = { ...middle(stage, isWide(stage) ? 0.72 : 0.94), y: 0 };
  return [
    backdrop(still(film), full(stage), "plain", { dim: 0.28, fades: [{ edge: "bottom", reach: 0.8, solid: 0.22 }] }),
    ...column(
      [
        [said(stage, film, at, { align: "center", max: 58, most: stage.h * 0.42 }), 0],
        [stars(stage, film.entry.rating, { ...at, size: 58, align: "center" }), 44],
        [filmTitle(stage, film.entry.title, { ...at, h: stage.h * 0.13 }, { align: "center", maxLines: 2, maxSize: 130 }), 50],
        [small(stage, "facts", "Year and director", yearAndDirector(stage, film), at, { align: "center", color: palette.tint }), 26],
        [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { align: "center", color: palette.dim, size: 28 }), 16],
        [handle(stage, { ...at, align: "center" }), 2],
      ],
      safe,
      "bottom",
    ),
  ];
};

/** Set like the opening of an article, down from the top left. */
export const editorial: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const at = { ...measure(stage), y: 0 };
  const indent = 44;
  const layers = column(
    [
      [filmTitle(stage, film.entry.title, { ...at, h: stage.h * 0.16 }, { maxLines: 3, maxSize: 150 }), 0],
      [small(stage, "facts", "Year and director", yearAndDirector(stage, film), at, { color: palette.tint, size: 34 }), 32],
      [handle(stage, { ...at, color: palette.ink }), 6],
      [said(stage, film, { x: at.x + indent, w: at.w - indent }, { max: 56, most: stage.h * 0.46 }), 56],
      [stars(stage, film.entry.rating, { ...at, size: 54 }), 50],
      [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { size: 28 }), 22],
    ],
    safe,
    "top",
  );
  const words = layers.find(({ id }) => id === "quote" || id === "tagline");
  return [
    backdrop(still(film), full(stage), "plain", { dim: 0.42, fades: isWide(stage) ? [{ edge: "left", reach: 0.8, solid: 0.15 }] : [{ edge: "top", reach: 0.8, solid: 0.15 }] }),
    ...layers,
    words ? block("bar", { x: at.x, y: words.box.y + 8, w: 5, h: words.box.h - 16 }, palette.tint, { label: "Rule" }) : null,
  ];
};

/** Everything on one dark panel in the middle of the still. */
export const focused: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const pad = isTall(stage) ? 72 : 52;
  const panel = { ...middle(stage, isWide(stage) ? 0.58 : 0.94), y: safe.y, h: safe.h };
  const inner = insetBox(panel, pad);
  const at = { x: inner.x, y: 0, w: inner.w };
  const layers = column(
    [
      [filmTitle(stage, film.entry.title, { ...at, h: stage.h * 0.13 }, { align: "center", maxLines: 2, maxSize: 120 }), 0],
      [small(stage, "facts", "Year and director", yearAndDirector(stage, film), at, { align: "center", color: palette.tint }), 28],
      [said(stage, film, at, { align: "center", max: 50, most: stage.h * 0.42 }), 40],
      [stars(stage, film.entry.rating, { ...at, size: 54, align: "center" }), 42],
      [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { align: "center", color: palette.dim, size: 28 }), 36],
      [handle(stage, { ...at, align: "center" }), 2],
    ],
    inner,
    "middle",
  );
  const [first, last] = [layers[0], layers.at(-1)!];
  const box = { x: panel.x, y: first.box.y - pad, w: panel.w, h: last.box.y + last.box.h - first.box.y + pad * 2 };
  return [
    backdrop(still(film), full(stage), "plain", { dim: 0.45 }),
    block("panel", box, "#0d0d0d", { alpha: 0.88, radius: 28, label: "Panel" }),
    block("panel-edge", box, palette.tint, { stroke: 2, alpha: 0.35, radius: 28, label: "Panel edge" }),
    ...layers,
  ];
};

/** Small print in the middle, with nothing else to look at but the still. */
export const minimal: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const at = { ...middle(stage, isWide(stage) ? 0.54 : 0.82), y: 0 };
  return [
    backdrop(still(film), full(stage), "plain", { dim: 0.58 }),
    ...column(
      [
        [block("rule", { x: stage.w / 2 - 36, y: 0, w: 72, h: 4 }, palette.tint, { label: "Rule" }), 0],
        [filmTitle(stage, film.entry.title, { ...at, h: stage.h * 0.1 }, { align: "center", maxLines: 2, maxSize: 84 }), 44],
        [small(stage, "facts", "Year and director", yearAndDirector(stage, film), at, { align: "center", size: 28 }), 24],
        [stars(stage, film.entry.rating, { ...at, size: 42, align: "center" }), 38],
        [said(stage, film, at, { align: "center", max: 44, most: stage.h * 0.4 }), 38],
        [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { align: "center", size: 26 }), 44],
        [handle(stage, { ...at, align: "center", color: palette.tint, size: 28 }), 2],
      ],
      safe,
      "middle",
    ),
  ];
};

/** The poster on the left, and what there is to say about it on the right. */
export const beside: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const w = film.poster ? (wide ? Math.min(safe.w * 0.34, (safe.h * 2) / 3) : safe.w * 0.44) : 0;
  const gap = film.poster ? (wide ? 84 : 48) : 0;
  const at = { x: safe.x + w + gap, y: 0, w: safe.w - w - gap };
  return [
    backdrop(still(film), full(stage), "plain", { dim: 0.66 }),
    poster(film.poster, { x: safe.x, y: safe.y + (safe.h - w * 1.5) / 2, w, h: w * 1.5 }, { radius: 12, shadow: true }),
    ...column(
      [
        [block("rule", { x: at.x, y: 0, w: 72, h: 5 }, palette.tint, { label: "Rule" }), 0],
        [filmTitle(stage, film.entry.title, { ...at, h: stage.h * 0.17 }, { maxLines: 4, maxSize: 130 }), 36],
        [small(stage, "year", "Year", year(stage, film), at, { color: palette.tint, strong: true }), 26],
        [small(stage, "director", "Director", directed(stage, film), at, { size: 28 }), 2],
        [stars(stage, film.entry.rating, { ...at, size: 48 }), 34],
        [said(stage, film, at, { max: 46, most: stage.h * 0.4 }), 38],
        [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { size: 26 }), 38],
        [handle(stage, { ...at, size: 28, color: palette.ink }), 2],
      ],
      safe,
      "middle",
    ),
  ];
};

/** A cover line at the foot, with a label and the year pinned to the top. */
export const magazine: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const at = { ...measure(stage, 0.7), y: 0 };
  const word = small(stage, "tag", "Label", t(stage.show.review && (stage.words.quote?.text ?? film.quote) ? "REVIEW" : "WATCHED"), { x: safe.x, y: 0, w: safe.w / 2 }, { strong: true, size: 28, color: palette.onTint }) as TextLayer;
  const tag = { x: safe.x, y: safe.y, w: stage.type.width(word.lines[0].text, word.face, word.size) + 48, h: word.box.h + 24 };
  const top = { y: tag.y + tag.h + 40, h: safe.y + safe.h - tag.y - tag.h - 40 };
  return [
    backdrop(still(film), full(stage), "plain", { dim: 0.26, fades: [{ edge: "bottom", reach: 0.78, solid: 0.24 }, { edge: "top", reach: 0.22 }] }),
    block("tag-field", tag, palette.tint, { label: "Label" }),
    { ...word, box: { ...word.box, x: tag.x + 24, y: tag.y + 12, w: tag.w - 48 } },
    small(stage, "year", "Year", year(stage, film), { x: safe.x + safe.w / 2, y: tag.y + 12, w: safe.w / 2 }, { align: "right", strong: true, size: 28 }),
    ...column(
      [
        [filmTitle(stage, film.entry.title, { ...at, h: stage.h * 0.24 }, { maxLines: 3, maxSize: 230 }), 0],
        [small(stage, "director", "Director", directed(stage, film), at, { color: palette.tint, strong: true }), 34],
        [stars(stage, film.entry.rating, { ...at, size: 50 }), 24],
        [block("rule", { x: at.x, y: 0, w: at.w, h: 2 }, palette.ink, { alpha: 0.35, grows: "right", label: "Rule" }), 36],
        [said(stage, film, at, { max: 46, most: stage.h * 0.3 }), 32],
        [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { color: palette.dim, size: 28 }), 30],
        [handle(stage, at), 2],
      ],
      top,
      "bottom",
    ),
  ];
};

/** The still left almost alone: title in the dark above it, words in the dark below. */
export const cinematic: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const at = { ...measure(stage, 0.66), y: 0 };
  const head = column(
    [
      [filmTitle(stage, film.entry.title, { ...at, h: stage.h * 0.14 }, { maxLines: 2, maxSize: 160 }), 0],
      [small(stage, "facts", "Year and director", yearAndDirector(stage, film), at, { strong: true, size: 30 }), 28],
    ],
    safe,
    "top",
  );
  const under = head.at(-1)!.box.y + head.at(-1)!.box.h + 60;
  return [
    backdrop(still(film), full(stage), "plain", { fades: [{ edge: "top", reach: 0.42, solid: 0.12 }, { edge: "bottom", reach: 0.52, solid: 0.16 }] }),
    ...head,
    ...column(
      [
        [stars(stage, film.entry.rating, { ...at, size: 56 }), 0],
        [said(stage, film, at, { max: 48, most: stage.h * 0.3 }), 34],
        [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { color: palette.dim, size: 28 }), 30],
        [handle(stage, at), 2],
      ],
      { y: under, h: safe.y + safe.h - under },
      "bottom",
    ),
  ];
};

/** The film's colour washing in from two corners. */
export const vibrant: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const at = { x: safe.x, y: 0, w: safe.w };
  const measured = middle(stage, isWide(stage) ? 0.7 : 0.94);
  const head = column(
    [
      [filmTitle(stage, film.entry.title, { ...at, h: stage.h * 0.18 }, { maxLines: 3, maxSize: 200 }), 0],
      [small(stage, "facts", "Year and director", yearAndDirector(stage, film), at, { size: 34 }), 34],
    ],
    safe,
    "top",
  );
  const foot = column(
    [
      [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { align: "center", size: 28 }), 0],
      [handle(stage, { ...at, align: "center", color: palette.ink }), 2],
    ],
    safe,
    "bottom",
  );
  const from = head.at(-1)!.box.y + head.at(-1)!.box.h + 50;
  const to = (foot[0]?.box.y ?? safe.y + safe.h) - 50;
  return [
    backdrop(still(film), full(stage), "plain", { dim: 0.46 }),
    block("wash", full(stage), wash(stage), { fixed: true, veil: { from: 0.86, to: 0, end: 0.46, slanted: true }, label: "Wash of colour" }),
    block("wash-below", full(stage), wash(stage), { fixed: true, veil: { from: 0, to: 0.5, start: 0.6, end: 1, slanted: true }, label: "Wash of colour" }),
    ...head,
    ...column(
      [
        [stars(stage, film.entry.rating, { ...at, size: 62, align: "center", color: palette.ink }), 0],
        [said(stage, film, measured, { align: "center", max: 56, strong: true }), 40],
      ],
      { y: from, h: to - from },
      "middle",
    ),
    ...foot,
  ];
};

/** The still in two tones, with the words high on it. */
export const duotone: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const at = { ...measure(stage, 0.62), y: 0 };
  return [
    backdrop(still(film), full(stage), "tinted", { dim: 0.46, fades: [{ edge: "top", reach: 0.5 }] }),
    ...column(
      [
        [filmTitle(stage, film.entry.title, { ...at, h: stage.h * 0.17 }, { maxLines: 3, maxSize: 170 }), 0],
        [small(stage, "facts", "Year and director", yearAndDirector(stage, film), at), 30],
        [stars(stage, film.entry.rating, { ...at, size: 54 }), 24],
        [block("rule", { x: at.x, y: 0, w: at.w, h: 3 }, palette.tint, { grows: "right", label: "Rule" }), 40],
        [said(stage, film, at, { max: 54, most: stage.h * 0.44 }), 40],
        [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { size: 28 }), 40],
        [handle(stage, { ...at, color: palette.ink }), 2],
      ],
      safe,
      "top",
    ),
  ];
};

/** The front page of a paper that prints one review. */
export const gazette: ReviewTemplate = (stage, film) => {
  const { safe } = stage;
  const wide = isWide(stage);
  const tall = isTall(stage);
  // Paper runs to the edge, so the print may stand higher than on a dark card.
  const top = tall ? safe.y - 40 : safe.y;
  const line = { x: safe.x, w: safe.w };
  const name = headline(stage, t("The Film Review"), { ...line, y: top, h: tall ? 84 : 58 }, { id: "masthead", label: "Masthead", align: "center", maxLines: 1, color: PRINT });
  const ears = name.box.y + name.box.h + 24;
  const half = safe.w / 2 - 12;
  const rule = ears + (tall ? 58 : 50);
  const body = rule + (tall ? 44 : 32);
  const foot = safe.y + safe.h;
  const score = stars(stage, film.entry.rating, { x: 0, y: 0, w: safe.w, size: tall ? 50 : 40, color: PRINT });
  const text = wide ? { x: safe.x, w: safe.w * 0.5 - 40 } : line;
  const at = { ...text, y: 0 };
  const heading: Item[] = [
    [filmTitle(stage, film.entry.title, { ...at, h: stage.h * (wide ? 0.2 : 0.12) }, { maxLines: 3, maxSize: 150, color: PRINT, onColour: true }), 0],
    [small(stage, "director", "Director", directed(stage, film), at, { color: PRINT_DIM, size: 30 }), 26],
    [score && { ...score, box: { ...score.box, x: text.x } }, 22],
  ];
  const head = column(heading, { y: body, h: foot - body }, "top");
  const under = head.at(-1)!.box.y + head.at(-1)!.box.h + 34;
  const room = foot - under;
  const words = column(
    [
      [said(stage, film, text, { max: 46, color: PRINT }), 0],
      [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { color: PRINT_DIM, size: 26 }), 28],
    ],
    { y: 0, h: wide ? room : room * 0.64 - 36 },
    "top",
  );
  const last = words.at(-1);
  // The picture takes the space a short review leaves.
  const pictureH = Math.min(safe.w, room - (last ? last.box.y + last.box.h + 36 : 0));
  const art = wide ? { x: safe.x + safe.w * 0.5, y: body, w: safe.w * 0.5, h: foot - body } : { x: safe.x, y: under, w: safe.w, h: pictureH };
  const from = wide ? under : under + pictureH + 36;
  return [
    block("page", full(stage), PAPER, { fixed: true, label: "Paper" }),
    backdrop(still(film), art, "plain"),
    name,
    small(stage, "year", "Year", year(stage, film), { x: safe.x, y: ears, w: half }, { color: PRINT_DIM, size: 24 }),
    handle(stage, { x: safe.x + safe.w - half, y: ears, w: half, align: "right", color: PRINT_DIM, size: 24 }),
    block("rule", { x: 0, y: rule, w: stage.w, h: 4 }, PRINT, { label: "Rule" }),
    ...head,
    ...words.map((layer) => ({ ...layer, box: { ...layer.box, y: layer.box.y + from } })),
  ];
};

/** Like a film's page: its still on top, and the entry on a slate below. */
export const filmPage: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const art = wide ? { x: stage.w * 0.44, y: 0, w: stage.w * 0.56, h: stage.h } : { x: 0, y: 0, w: stage.w, h: stage.h * (isTall(stage) ? 0.5 : 0.4) };
  const at = { ...measure(stage, 0.52), y: 0 };
  const heading = filmTitle(stage, film.entry.title, { ...at, h: stage.h * (wide ? 0.2 : 0.12) }, { maxLines: 3, maxSize: 140 });
  // The title stands on the still's last fade.
  const y = wide ? safe.y : Math.max(safe.y, art.h - heading.box.h - 40);
  return [
    block("slate", full(stage), SLATE, { fixed: true, label: "Slate" }),
    backdrop(still(film), art, "plain", { fades: wide ? [{ edge: "left", reach: 0.6, into: SLATE }] : [{ edge: "bottom", reach: 0.7, solid: 0.04, into: SLATE }] }),
    ...column(
      [
        [heading, 0],
        [small(stage, "facts", "Year and director", yearAndDirector(stage, film), at), 28],
        [handle(stage, { ...at, color: palette.tint }), 2],
        [stars(stage, film.entry.rating, { ...at, size: 54 }), 30],
        [block("rule", { x: at.x, y: 0, w: at.w, h: 2 }, palette.ink, { alpha: 0.18, label: "Rule" }), 38],
        [said(stage, film, at, { max: 50, color: "#c4d2de" }), 36],
        [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { color: palette.dim, size: 28 }), 34],
      ],
      { y, h: safe.y + safe.h - y },
      "top",
    ),
  ];
};

/** A year-in-review slide for one film, with its score as a ring. */
export const wrapped: ReviewTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { rating } = film.entry;
  const scored = stage.show.rating && rating !== null;
  const size = scored ? (isTall(stage) ? 190 : 150) : 0;
  const foot = safe.y + safe.h;
  const ring = { x: safe.x + safe.w - size, y: foot - size, w: size, h: size };
  const half = safe.w / 2 - 16;
  const corner = stack(
    [
      [small(stage, "year", "Year", year(stage, film), { x: safe.x, y: 0, w: half }, { strong: true, size: 40, color: palette.ink }), 0],
      [small(stage, "director", "Director", directed(stage, film), { x: safe.x, y: 0, w: half }, { size: 28 }), 2],
    ],
    { top: safe.y },
  );
  const name = handle(stage, { x: safe.x + half + 32, y: safe.y + 12, w: half, align: "right", color: palette.ink, size: 28 });
  const pill = name && { x: name.box.x + name.lines[0].x - 56, y: safe.y, w: name.box.w - name.lines[0].x + 56, h: name.box.h + 24 };
  const words = { x: safe.x, y: 0, w: (wide ? safe.w * 0.64 : safe.w) - (scored ? size + 48 : 0) };
  const review = column(
    [
      [headline({ ...stage, words: {} }, "“", { ...words, h: 60 }, { id: "mark", label: "Quotation mark", face: stage.strong, maxLines: 1, maxSize: 150, color: palette.tint }), 0],
      [said(stage, film, words, { max: 44, strong: true, bare: true, most: stage.h * 0.26 }), 0],
      [small(stage, "date", "Date", watchedLine(stage, film.entry), words, { color: palette.dim, size: 26 }), 24],
    ],
    { y: safe.y + safe.h * 0.56, h: safe.h * 0.44 },
    "bottom",
  );
  const speaks = review.some(({ id }) => id === "quote");
  const above = review[0]?.box.y ?? foot;
  const title = filmTitle(stage, film.entry.title, { x: safe.x, y: 0, w: safe.w, h: stage.h * (wide ? 0.3 : 0.24) }, { maxLines: 3, maxSize: 260 });
  const start = safe.y + (isTall(stage) ? 160 : 120);
  return [
    backdrop(still(film), full(stage), "plain", { dim: 0.38, fades: [{ edge: "bottom", reach: 0.7, solid: 0.2 }] }),
    block("wash", full(stage), wash(stage), { fixed: true, veil: { from: 0.72, to: 0, end: 0.5 }, label: "Wash of colour" }),
    ...corner,
    pill && block("pill", pill, palette.ink, { stroke: 2.5, radius: pill.h / 2, alpha: 0.7, label: "Pill" }),
    name && { ...name, box: { ...name.box, x: name.box.x - 28 } },
    { ...title, box: { ...title.box, y: Math.max(start, Math.min(start + (above - start) * 0.62, above - 50) - title.box.h) } },
    ...review.filter(({ id }) => id !== "mark" || speaks),
    ...(scored
      ? [
          block("ring-track", ring, palette.ink, { stroke: 10, arc: 1, alpha: 0.2, label: "Ring" }),
          block("ring", ring, palette.tint, { stroke: 10, arc: rating / 5, label: "Ring" }),
          headline(stage, formatRating(rating), { x: ring.x + size * 0.16, y: ring.y + size * 0.32, w: size * 0.68, h: size * 0.36 }, { id: "stars", label: "Rating", face: stage.strong, align: "center", maxLines: 1 }),
        ]
      : []),
  ];
};
