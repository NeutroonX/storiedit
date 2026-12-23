import type { FilmSubject, Layer, ShapeLayer, Stage } from "../types";
import { line, passage } from "../text";
import {
  backdrop, block, chips, director, facts, filmTitle, formatDate, formatRating, formatRuntime, handle, insetBox,
  isTall, isWide, poster, say, small, stack, stars, title, turned, watchedLine,
} from "./parts";

/** Layouts built as things a filmgoer would keep: a tape, a ticket stub's receipt, a strip of film. */
type FilmTemplate = (stage: Stage, film: FilmSubject) => (Layer | null)[];

const full = (stage: Stage) => ({ x: 0, y: 0, w: stage.w, h: stage.h });
const PAPER = "#f1ece1";
const PRINT = "#17140f";
const SHELL = "#131316";

const typed = (stage: Stage, weight = 700) => ({ ...stage.faceOf("typed"), weight });
const runtime = (stage: Stage, { details }: FilmSubject) => (details?.runtime ? formatRuntime(details.runtime, stage.locale) : null);
const chipFacts = (stage: Stage, film: FilmSubject) =>
  stage.show.credits ? [film.entry.year ? String(film.entry.year) : null, runtime(stage, film), ...(film.details?.genres.slice(0, 2) ?? [])] : [];

/** A steady number for one film, so its bars and seat never change between the preview and the export. */
function seedOf(text: string): number {
  let seed = 7;
  for (const char of text) seed = (seed * 31 + char.codePointAt(0)!) % 100_003;
  return seed;
}

/** The poster on a pale mount, with its facts set beneath. */
export const framed: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { entry } = film;
  const pad = 30;
  const share = isTall(stage) ? 0.9 : 0.76;
  const mount = wide ? safe : { ...safe, x: safe.x + (safe.w * (1 - share)) / 2, w: safe.w * share };
  const inner = insetBox(mount, pad);
  const beside = inner.h / 1.5;
  const text = wide ? { x: inner.x + beside + 70, y: 0, w: inner.w - beside - 110 } : { x: inner.x + 24, y: 0, w: inner.w - 48 };
  const align = wide ? "left" : "center";
  const signed = [watchedLine(stage, entry), stage.show.handle && stage.handle && `@${stage.handle}`].filter(Boolean).join(", ");
  const rows = stack(
    [
      [filmTitle(stage, entry.title, { ...text, h: wide ? 300 : inner.h * 0.11 }, { align, maxLines: 2, maxSize: wide ? 170 : 130, color: palette.ground, onColour: true }), 0],
      [small(stage, "director", "Director", stage.show.credits ? director(stage, film) : null, text, { align, color: palette.ground }), 22],
      [stars(stage, entry.rating, { ...text, size: 46, align, color: palette.ground }), 24],
      [small(stage, "date", "Date", signed || null, text, { align, size: 26, color: palette.ground }), 20],
    ],
    { bottom: inner.y + inner.h - 24 },
  );
  // The poster takes whatever height the words leave, and keeps its own shape so that no lettering is cut off.
  const artH = wide ? inner.h : rows[0].box.y - inner.y - 46;
  const artW = Math.min(wide ? beside : inner.w, artH / 1.5);
  const art = { x: wide ? inner.x : inner.x + (inner.w - artW) / 2, y: inner.y, w: artW, h: artH };
  return [
    backdrop(film.still ?? film.poster, full(stage), "soft", { dim: 0.3 }),
    block("mount", mount, palette.ink, { radius: 56, shadow: true, fixed: true, label: "Mount" }),
    poster(film.poster ?? film.still, art, { radius: 34 }),
    ...rows,
    ...(wide ? chips(stage, chipFacts(stage, film), { ...text, y: inner.y + 24 }, { color: palette.ground, size: 26 }) : []),
  ];
};

/** Full-bleed art behind one pane of frosted glass. */
export const glass: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { entry } = film;
  const src = film.still ?? film.poster;
  const paneH = safe.h * (wide ? 0.62 : isTall(stage) ? 0.34 : 0.44);
  const pane = { x: safe.x, y: safe.y + safe.h - paneH, w: wide ? safe.w * 0.52 : safe.w, h: paneH };
  const inner = insetBox(pane, 48);
  const at = { x: inner.x, y: 0, w: inner.w };
  const [first] = chips(stage, ["0"], { ...at, y: 0 });
  const chipH = first.box.h;
  const rows = stack(
    [
      [filmTitle(stage, entry.title, { ...at, h: paneH * 0.34 }, { maxLines: 2, maxSize: 150 }), 0],
      [stars(stage, entry.rating, { ...at, size: 44 }), 30],
      [small(stage, "date", "Date", watchedLine(stage, entry), at), 20],
      [handle(stage, at), 0],
    ],
    { bottom: inner.y + inner.h },
  );
  return [
    backdrop(film.poster ?? src, full(stage), "plain", { crop: { y: 0.25 }, fades: [{ edge: "bottom", reach: 0.5 }] }),
    src === null ? null : { type: "art", id: "pane", label: "Glass", box: pane, src: film.poster ?? src, treatment: "soft", crop: { x: 0.5, y: 0.25, zoom: 1 }, scene: full(stage), radius: 54, dim: 0.42 },
    block("pane-edge", pane, palette.ink, { stroke: 2, alpha: 0.35, radius: 54, fixed: true, label: "Glass" }),
    ...chips(stage, chipFacts(stage, film), { ...at, y: Math.min(inner.y, rows[0].box.y - chipH - 34) }),
    ...rows,
  ];
};

/** The moment the title appears on screen, bars and all. */
export const titleCard: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const bar = wide ? stage.h * 0.13 : stage.h * 0.16;
  const middle = { x: safe.x + safe.w * 0.06, w: safe.w * 0.88 };
  const names = film.details?.directors.slice(0, 2).join(", ");
  const rows = stack(
    [
      [small(stage, "director", "Director", stage.show.credits && names ? say(stage, "a film by {names}", { names }) : null, { ...middle, y: 0 }, { align: "center", size: 36 }), 0],
      [filmTitle(stage, film.entry.title, { ...middle, y: 0, h: stage.h * 0.26 }, { align: "center", maxLines: 3, maxSize: 240, color: stage.drawn ? palette.ink : palette.tint }), 40],
    ],
    { top: 0 },
  );
  const height = rows.length ? rows[rows.length - 1].box.y + rows[rows.length - 1].box.h : 0;
  const placed = rows.map((layer) => ({ ...layer, box: { ...layer.box, y: layer.box.y + (stage.h - height) / 2 } }));
  const footY = stage.h - bar + (bar - 44) / 2;
  const foot = { x: safe.x, y: Math.min(footY, safe.y + safe.h - 44), w: safe.w };
  return [
    backdrop(film.still ?? film.poster, { x: 0, y: bar, w: stage.w, h: stage.h - bar * 2 }, "plain", { dim: 0.42 }),
    ...placed,
    stars(stage, film.entry.rating, { ...foot, size: 40, color: palette.ink }),
    small(stage, "date", "Date", watchedLine(stage, film.entry), { ...foot, x: foot.x + foot.w * 0.4, w: foot.w * 0.6 }, { align: "right", size: 28, color: palette.dim }),
    handle(stage, { x: safe.x, y: Math.max(safe.y - 20, bar / 2 - 20), w: safe.w, align: "center" }),
  ];
};

/** A collector's edition: a coloured spine with the title running up it. */
export const spine: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const { entry } = film;
  const w = isWide(stage) ? 210 : 190;
  const size = 92;
  // Laid out flat, then stood on end: the box is as wide as the spine is tall.
  const flat = title(stage, entry.title, { x: 0, y: 0, w: safe.h * 0.72, h: size }, { maxLines: 1, maxSize: size, color: palette.onTint });
  const upright = { ...flat, rotate: -90, box: { ...flat.box, x: w / 2 - flat.box.w / 2, y: safe.y + safe.h - flat.box.w / 2 - flat.box.h / 2 } };
  const text = { x: w + 60, y: 0, w: stage.w - w - 60 - safe.x };
  return [
    backdrop(film.poster ?? film.still, { x: w, y: 0, w: stage.w - w, h: stage.h }, "plain", { crop: { y: 0.3 }, fades: [{ edge: "bottom", reach: 0.42, solid: 0.12 }] }),
    block("spine", { x: 0, y: 0, w, h: stage.h }, palette.tint, { fixed: true, label: "Spine" }),
    upright,
    small(stage, "year", "Year", stage.show.credits && entry.year ? String(entry.year) : null, { x: 0, y: safe.y, w }, { align: "center", size: 40, strong: true, color: palette.onTint }),
    ...stack(
      [
        [stars(stage, entry.rating, { ...text, size: 56 }), 0],
        [small(stage, "director", "Director", stage.show.credits ? director(stage, film) : null, text, { size: 40, strong: true }), 26],
        [small(stage, "date", "Date", watchedLine(stage, entry), text), 4],
        [handle(stage, text), 2],
      ],
      { bottom: safe.y + safe.h },
    ),
  ];
};

/** Three frames cut from the reel. */
export const strip: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { entry } = film;
  const src = film.still ?? film.poster;
  const textH = isTall(stage) ? 330 : 250;
  const reel = wide
    ? { x: 0, y: safe.y, w: stage.w, h: safe.h - textH }
    : { x: safe.x + safe.w * 0.09, y: 0, w: safe.w * 0.82, h: safe.y + safe.h - textH };
  const edge = wide ? reel.h * 0.13 : reel.w * 0.11;
  const frames = 3;
  const gap = 14;
  const holes: ShapeLayer[] = [];
  const long = wide ? reel.w : reel.h;
  const hole = edge * 0.42;
  const pitch = hole * 2.1;
  for (let i = 0; i * pitch < long; i++) {
    for (const side of [0, 1]) {
      const along = i * pitch + pitch * 0.25;
      const across = side ? (wide ? reel.h : reel.w) - edge / 2 - hole / 2 : edge / 2 - hole / 2;
      const box = wide ? { x: reel.x + along, y: reel.y + across, w: hole * 0.8, h: hole } : { x: reel.x + across, y: reel.y + along, w: hole, h: hole * 0.8 };
      holes.push(block(`hole-${side}-${i}`, box, palette.tint, { radius: hole * 0.2, fixed: true, label: "Perforation" }));
    }
  }
  const inner = wide ? { x: reel.x, y: reel.y + edge, w: reel.w, h: reel.h - edge * 2 } : { x: reel.x + edge, y: reel.y, w: reel.w - edge * 2, h: reel.h };
  const cell = ((wide ? inner.w : inner.h) - gap * (frames - 1)) / frames;
  const text = { x: safe.x, y: 0, w: safe.w };
  const ink = stage.drawn ? palette.ink : palette.onTint;
  return [
    stage.drawn ? null : block("ground", full(stage), palette.tint, { fixed: true, label: "Colour field" }),
    block("reel", reel, "#0b0b0c", { fixed: true, label: "Film strip" }),
    ...holes,
    ...Array.from({ length: frames }, (_, i): Layer | null => {
      const box = wide ? { x: inner.x + i * (cell + gap), y: inner.y, w: cell, h: inner.h } : { x: inner.x, y: inner.y + i * (cell + gap), w: inner.w, h: cell };
      const frame = poster(src, box, { id: `frame-${i}`, radius: 10 });
      return frame && { ...frame, label: "Frame", crop: { x: 0.18 + i * 0.32, y: 0.35, zoom: 1.25 } };
    }),
    ...stack(
      [
        [filmTitle(stage, entry.title, { ...text, h: textH * 0.36 }, { maxLines: 2, maxSize: 130, color: ink, onColour: true }), 0],
        [stars(stage, entry.rating, { ...text, size: 42, color: ink }), 24],
        [small(stage, "date", "Date", [watchedLine(stage, entry), stage.show.handle && stage.handle && `@${stage.handle}`].filter(Boolean).join(", ") || null, text, { size: 28, color: ink }), 14],
      ],
      { bottom: safe.y + safe.h },
    ),
  ];
};

/** A clapperboard, chalked up for this viewing. */
export const slate: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { entry } = film;
  const board = wide ? { ...safe, x: safe.x + safe.w * 0.12, w: safe.w * 0.76 } : { ...safe, y: safe.y + safe.h * (isTall(stage) ? 0.12 : 0.02), h: safe.h * (isTall(stage) ? 0.76 : 0.96) };
  const clap = board.h * 0.13;
  const pad = 46;
  const inner = { x: board.x + pad, w: board.w - pad * 2 };
  const top = board.y + clap * 2 + 26;
  const bottom = board.y + board.h - 34;
  const titleH = (bottom - top) * 0.4;
  const rowH = (bottom - top - titleH) / 2;
  const cell = (id: string, name: "Director" | "Date" | "Rating" | "Take", value: string | null, column: number, row: number) => {
    const x = inner.x + (inner.w / 2) * column;
    const y = top + titleH + rowH * row;
    const w = inner.w / 2 - 24;
    return [
      block(`rule-${id}`, { x, y, w: column ? w + 24 : w + 24, h: 3 }, palette.ink, { alpha: 0.4, fixed: true, label: "Rule" }),
      small(stage, `${id}-name`, name, say(stage, name), { x, y: y + 16, w }, { size: 24, color: palette.dim }),
      value ? line(stage, value, { x, y: y + (isTall(stage) ? 56 : 48), w }, { id, label: name, size: Math.min(46, rowH * 0.32), face: typed(stage) }) : null,
    ];
  };
  return [
    backdrop(film.still ?? film.poster, full(stage), "tinted", { dim: 0.35 }),
    block("board", { ...board, y: board.y + clap, h: board.h - clap }, SHELL, { radius: 26, shadow: true, fixed: true, label: "Board" }),
    block("clap-low", { x: board.x, y: board.y + clap, w: board.w, h: clap * 0.82 }, SHELL, { slants: palette.ink, radius: 14, fixed: true, label: "Clapper" }),
    { ...block("clap-high", { x: board.x, y: board.y + clap * 0.06, w: board.w, h: clap * 0.82 }, SHELL, { slants: palette.ink, radius: 14, label: "Clapper" }), rotate: wide ? -2 : -4, fixed: true },
    small(stage, "title-name", "Title", say(stage, "Title"), { x: inner.x, y: top, w: inner.w }, { size: 24, color: palette.dim }),
    filmTitle(stage, entry.title, { x: inner.x, y: top + 46, w: inner.w, h: titleH - 84 }, { maxLines: 2, maxSize: 190, color: palette.tint }),
    ...cell("director", "Director", stage.show.credits ? director(stage, film) : null, 0, 0),
    ...cell("date", "Date", stage.show.date ? formatDate(entry.watchedOn, stage.locale) : null, 1, 0),
    ...cell("score", "Rating", stage.show.rating && entry.rating !== null ? say(stage, "{rating} out of 5", { rating: formatRating(entry.rating) }) : null, 0, 1),
    ...cell("take", "Take", stage.show.rewatch ? (entry.rewatch ? "2" : "1") : null, 1, 1),
    isTall(stage) ? handle(stage, { x: safe.x, y: safe.y + safe.h - 44, w: safe.w, align: "center", color: palette.ink }) : null,
  ];
};

/** Taped off the television, with the name written on the label. */
export const tape: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { entry } = film;
  const w = wide ? Math.min(safe.w, safe.h * 1.62) : safe.w;
  const h = wide ? safe.h * 0.94 : Math.min(safe.h * 0.86, w * 0.92);
  const shell = { x: (stage.w - w) / 2, y: safe.y + (safe.h - h) / 2, w, h };
  const label = { x: shell.x + w * 0.06, y: shell.y + h * 0.07, w: w * 0.88, h: h * 0.5 };
  const bands = ["#e4572e", "#f0a202", "#7fb069", "#2e86ab", palette.tint];
  const bandH = label.h * 0.055;
  const view = { x: shell.x + w * 0.24, y: shell.y + h * 0.65, w: w * 0.52, h: h * 0.24 };
  const reel = view.h * 0.78;
  const text = { x: label.x + 40, y: 0, w: label.w - 80 };
  const hand = stage.logo || stage.words.title?.voice ? undefined : stage.faceOf("script");
  return [
    backdrop(film.still ?? film.poster, full(stage), "soft", { dim: 0.25 }),
    block("shell", shell, SHELL, { radius: 34, shadow: true, fixed: true, label: "Tape" }),
    block("shell-edge", insetBox(shell, 10), palette.ink, { stroke: 2, alpha: 0.14, radius: 28, fixed: true, label: "Tape" }),
    block("label", label, PAPER, { radius: 14, fixed: true, label: "Paper" }),
    ...bands.map((color, i) => block(`band-${i}`, { x: label.x, y: label.y + label.h - bandH * (bands.length - i) - 22, w: label.w, h: bandH }, color, { fixed: true, label: "Stripe" })),
    ...stack(
      [
        [filmTitle(stage, entry.title, { ...text, h: label.h * 0.34 }, { maxLines: 2, maxSize: 150, color: PRINT, onColour: true, face: hand }), 0],
        [stage.show.credits || stage.show.date ? line(stage, [stage.show.credits ? facts(stage, film) : null, stage.show.date ? formatDate(entry.watchedOn, stage.locale) : null].filter(Boolean).join("  ") || " ", text, { id: "facts", label: "Year and length", size: 32, face: typed(stage), color: PRINT }) : null, 34],
      ],
      { top: label.y + label.h * 0.13 },
    ),
    block("window", view, "#050506", { radius: 18, fixed: true, label: "Window" }),
    ...[0.2, 0.8].flatMap((at, i) => {
      const cx = view.x + view.w * at;
      const cy = view.y + view.h / 2;
      return [
        block(`reel-${i}`, { x: cx - reel / 2, y: cy - reel / 2, w: reel, h: reel }, PAPER, { radius: reel / 2, alpha: 0.92, fixed: true, label: "Reel" }),
        block(`hub-${i}`, { x: cx - reel * 0.26, y: cy - reel * 0.26, w: reel * 0.52, h: reel * 0.52 }, "#050506", { radius: reel * 0.26, fixed: true, label: "Reel" }),
      ];
    }),
    ...(wide
      ? [stars(stage, entry.rating, { x: shell.x + w * 0.79, y: view.y + view.h / 2 - 17, w: w * 0.18, size: 34, color: palette.ink })]
      : [
          stars(stage, entry.rating, { x: safe.x, y: Math.max(safe.y, shell.y - 104), w: safe.w, size: 60, align: "center", color: palette.ink }),
          isTall(stage) ? handle(stage, { x: safe.x, y: shell.y + shell.h + 50, w: safe.w, align: "center", color: palette.ink }) : null,
        ]),
  ];
};

/** What the box office would print. */
export const receipt: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { entry } = film;
  const w = wide ? safe.w * 0.42 : isTall(stage) ? safe.w * 0.8 : safe.w * 0.66;
  const pad = 44;
  const left = wide ? safe.x + safe.w - w : (stage.w - w) / 2;
  const x = left + pad;
  const width = w - pad * 2;
  const size = isTall(stage) ? 32 : 26;
  const rows: [string, string | null][] = [
    [say(stage, "Date"), stage.show.date ? formatDate(entry.watchedOn, stage.locale) : null],
    [say(stage, "Length"), stage.show.credits ? runtime(stage, film) : null],
    [say(stage, "Director"), stage.show.credits ? (film.details?.directors[0] ?? null) : null],
    [say(stage, "Guest"), stage.show.handle && stage.handle ? `@${stage.handle}` : null],
  ];
  const listed = rows.filter((row): row is [string, string] => row[1] !== null);
  const pitch = size * 1.9;
  const codeH = safe.h * 0.09;
  const title = filmTitle(stage, entry.title, { x, y: 0, w: width, h: safe.h * 0.17 }, { align: "center", maxLines: 3, maxSize: 130, color: PRINT, onColour: true });
  // The paper is torn where the print ends.
  const long = Math.min(safe.h, pad + 70 + title.box.h + 54 + listed.length * pitch + 44 + size * 3.2 + codeH + pad);
  const paper = { x: left, y: safe.y + (safe.h - long) / 2, w, h: long };
  const heading = { ...title, box: { ...title.box, y: paper.y + pad + 70 } };
  const list = heading.box.y + heading.box.h + 54;
  const codeY = paper.y + long - pad - codeH;
  const totalY = codeY - size * 3.2;
  const seed = seedOf(entry.title);
  let cursor = x;
  const bars: Layer[] = [];
  for (let i = 0; cursor < x + width; i++) {
    const bar = 3 + ((seed >> i % 13) % 4) * 3;
    const room = Math.min(bar, x + width - cursor);
    if (i % 2 === 0) bars.push(block(`bar-${i}`, { x: cursor, y: codeY, w: room, h: codeH }, PRINT, { fixed: true, label: "Bar" }));
    cursor += bar;
  }
  return [
    backdrop(film.still ?? film.poster, full(stage), wide ? "plain" : "tinted", { dim: 0.15, crop: wide ? { x: 0.3 } : undefined }),
    block("paper", paper, PAPER, { shadow: true, radius: 6, fixed: true, label: "Paper" }),
    line(stage, say(stage, "Admit one"), { x, y: paper.y + pad, w: width }, { id: "admit", label: "Heading", size, align: "center", face: typed(stage), color: PRINT }),
    heading,
    ...listed.flatMap(([name, value], i) => {
      const y = list + i * pitch;
      const nameW = stage.type.width(name, typed(stage, 400), size) + 20;
      return [
        line(stage, name, { x, y, w: width }, { id: `row-name-${i}`, label: "Label", size, face: typed(stage, 400), color: PRINT }),
        line(stage, value, { x: x + nameW, y, w: width - nameW }, { id: `row-${i}`, label: "Fact", size, face: typed(stage), align: "right", color: PRINT }),
      ].map((layer, side) => (side ? layer : { ...layer, box: { ...layer.box, w: nameW } }));
    }),
    block("total-rule", { x, y: totalY - 20, w: width, h: 4 }, PRINT, { fixed: true, label: "Rule" }),
    stars(stage, entry.rating, { x, y: totalY + size * 0.4, w: width, size: size * 1.5, align: "center", color: PRINT }),
    ...bars,
    wide ? null : block("tint-line", { x: paper.x, y: paper.y, w: paper.w, h: 10 }, palette.tint, { fixed: true, label: "Stripe" }),
  ];
};

/** An instant photograph of the film, captioned by hand. */
export const instant: FilmTemplate = (stage, film) => {
  const { safe } = stage;
  const wide = isWide(stage);
  const { entry } = film;
  const align = wide ? "left" : "center";
  const shape = 0.86;
  const beside = safe.h * 0.9;
  const sideX = safe.x + safe.w * 0.06 + beside * shape + 130;
  const side = wide ? { x: sideX, y: 0, w: safe.x + safe.w - sideX } : { x: safe.x, y: 0, w: safe.w };
  const rows = stack(
    [
      [stars(stage, entry.rating, { ...side, size: 54, align }), 0],
      [small(stage, "director", "Director", stage.show.credits ? director(stage, film) : null, side, { align, size: 38, strong: true }), 24],
      [small(stage, "date", "Date", watchedLine(stage, entry), side, { align }), 4],
      [handle(stage, { ...side, align }), 0],
    ],
    { bottom: safe.y + safe.h - (wide ? safe.h * 0.05 : 0) },
  );
  // Beside the words, or above them in whatever room they leave once it is tilted.
  const room = wide ? safe.h : (rows[0]?.box.y ?? safe.y + safe.h) - safe.y - 80;
  const h = wide ? beside : Math.min(room, (safe.w * 0.92) / shape);
  const w = h * shape;
  const card = { x: wide ? safe.x + safe.w * 0.06 : (stage.w - w) / 2, y: safe.y + (room - h) / 2, w, h };
  const pad = w * 0.06;
  const art = { x: card.x + pad, y: card.y + pad, w: w - pad * 2, h: h * 0.72 };
  const caption = filmTitle(
    stage, entry.title,
    { x: art.x, y: art.y + art.h + h * 0.055, w: art.w, h: h * 0.105 },
    { align: "center", maxLines: 1, maxSize: 110, color: PRINT, onColour: true, face: stage.faceOf("script") },
  );
  const print = [block("card", card, PAPER, { radius: 10, shadow: true, label: "Photo" }), poster(film.still ?? film.poster, art, { radius: 4 }), caption];
  return [
    backdrop(film.still ?? film.poster, full(stage), "soft", { dim: 0.45 }),
    ...turned(print, wide ? -4 : -3, { x: card.x + w / 2, y: card.y + h / 2 }),
    ...rows,
  ];
};

/** One circle, one colour, one line of type. */
export const round: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { entry } = film;
  const across = wide ? safe.h : isTall(stage) ? safe.w : safe.h * 0.62;
  const disc = { x: wide ? stage.w - across - safe.x : stage.w - across * 0.94, y: safe.y, w: across, h: across };
  const text = { x: safe.x, y: 0, w: wide ? safe.w - across - 60 : safe.w };
  const color = stage.drawn ? palette.ink : palette.onTint;
  return [
    stage.drawn ? null : block("ground", full(stage), palette.tint, { fixed: true, label: "Colour field" }),
    poster(film.still ?? film.poster, disc, { radius: across / 2 }),
    ...stack(
      [
        [title(stage, entry.title, { ...text, h: wide ? safe.h * 0.42 : safe.h * (isTall(stage) ? 0.2 : 0.16) }, { maxLines: wide ? 4 : 3, maxSize: 210, color, face: stage.words.title?.voice ? undefined : { ...stage.strong, weight: 800 } }), 0],
        [stars(stage, entry.rating, { ...text, size: 44, color }), 32],
        [small(stage, "facts", "Year and length", stage.show.credits ? [director(stage, film), runtime(stage, film)].filter(Boolean).join(", ") : null, text, { color }), 22],
        [small(stage, "date", "Date", watchedLine(stage, entry), text, { color }), 0],
        [handle(stage, { ...text, color }), 0],
      ],
      { bottom: safe.y + safe.h },
    ),
  ];
};

/** The room it was seen in, with one seat taken. */
export const seats: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { entry } = film;
  const hall = wide ? { x: safe.x + safe.w * 0.46, y: safe.y, w: safe.w * 0.54, h: safe.h } : { ...safe, h: safe.h * (isTall(stage) ? 0.72 : 0.62) };
  const screen = { x: hall.x, y: hall.y, w: hall.w, h: Math.min(hall.w * 0.45, hall.h * 0.45) };
  const columns = 13;
  const aisle = 6;
  const pitch = hall.w / columns;
  const top = screen.y + screen.h + pitch * 1.1;
  const rows = Math.max(2, Math.floor((hall.y + hall.h - top) / pitch));
  const seed = seedOf(entry.title + (entry.watchedOn ?? ""));
  const mine = { row: Math.min(rows - 1, 1 + (seed % Math.max(1, rows - 1))), column: (aisle + 1 + (seed % 5)) % columns };
  const text = wide ? { x: safe.x, y: 0, w: safe.w * 0.4 } : { x: safe.x, y: 0, w: safe.w };
  return [
    backdrop(film.still ?? film.poster, full(stage), "soft", { dim: 0.72 }),
    ...Array.from({ length: rows * columns }, (_, i): ShapeLayer | null => {
      const row = Math.floor(i / columns);
      const column = i % columns;
      if (column === aisle) return null;
      const taken = row === mine.row && column === mine.column;
      const size = pitch * 0.68;
      return block(`seat-${i}`, { x: hall.x + column * pitch + (pitch - size) / 2, y: top + row * pitch, w: size, h: size }, taken ? palette.tint : palette.ink, { radius: size * 0.3, alpha: taken ? 1 : 0.2, fixed: true, label: "Seat" });
    }),
    poster(film.still ?? film.poster, screen, { id: "screen", radius: 22, shadow: true }),
    ...stack(
      [
        [filmTitle(stage, entry.title, { ...text, h: safe.h * (wide ? 0.32 : isTall(stage) ? 0.11 : 0.12) }, { maxLines: wide ? 3 : 2, maxSize: 150 }), 0],
        [stars(stage, entry.rating, { ...text, size: 44 }), 26],
        [small(stage, "date", "Date", watchedLine(stage, entry), text), 16],
        [handle(stage, text), 0],
      ],
      { bottom: safe.y + safe.h },
    ),
  ];
};

/** The review as a subtitle under the still. */
export const subtitle: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const pictureH = wide ? stage.h * 0.8 : isTall(stage) ? stage.h * 0.5 : stage.h * 0.66;
  const picture = { x: 0, y: wide ? stage.h * 0.06 : (stage.h - pictureH) * 0.42, w: stage.w, h: pictureH };
  const words = { x: safe.x + safe.w * 0.06, y: picture.y + pictureH * 0.4, w: safe.w * 0.88, h: pictureH * 0.55 };
  const foot = safe.y + safe.h - 44;
  return [
    backdrop(film.still ?? film.poster, picture, "plain", { fades: [{ edge: "bottom", reach: 0.7 }] }),
    passage(stage, film.quote ?? "", words, { id: "quote", label: "Quote", max: 58, min: 30, leading: 1.3, align: "center", anchor: "bottom", face: stage.strong, color: "#f7e98e" }),
    small(stage, "film", "Film", [film.entry.title, film.entry.year].filter(Boolean).join(", "), { x: safe.x, y: foot, w: safe.w * 0.66 }, { strong: true, size: 30 }),
    handle(stage, { x: safe.x + safe.w * 0.68, y: foot, w: safe.w * 0.32, align: "right" }),
    isTall(stage) || !wide ? stars(stage, film.entry.rating, { x: safe.x, y: safe.y, w: safe.w, size: 44, align: "center", color: palette.ink }) : null,
  ];
};
