import type { Message } from "@/lib/i18n";
import { passage } from "../text";
import type { FilmSubject, Layer, Stage } from "../types";
import {
  backdrop, block, director, facts, formatDate, formatRating, formatRuntime, filmTitle, handle, insetBox, isTall, isWide,
  names, poster, say, small, stack, stars, title, watchedLine,
} from "./parts";

type FilmTemplate = (stage: Stage, film: FilmSubject) => (Layer | null)[];

const full = (stage: Stage) => ({ x: 0, y: 0, w: stage.w, h: stage.h });

/** Stepped title over tinted art, small facts pinned to opposite corners. */
export const marquee: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const half = safe.w / 2 - 20;
  const right = safe.x + safe.w - half;
  const thumb = isTall(stage) ? 250 : 190;
  const top = safe.y + (isTall(stage) ? 150 : 90);
  const heading = filmTitle(stage, film.entry.title, { x: safe.x, y: top, w: safe.w, h: stage.h * (isWide(stage) ? 0.42 : 0.33) }, { align: "stagger", maxLines: 3 });
  const under = heading.box.y + heading.box.h + 48;
  const foot = safe.y + safe.h;

  return [
    backdrop(film.still ?? film.poster, full(stage), "tinted", { dim: 0.32, fades: [{ edge: "bottom", reach: 0.52, solid: 0.12 }, { edge: "top", reach: 0.16 }] }),
    small(stage, "director", "Director", stage.show.credits ? director(stage, film) : null, { x: safe.x, y: safe.y, w: half }),
    small(stage, "facts", "Year and length", stage.show.credits ? facts(stage, film) : null, { x: right, y: safe.y, w: half }, { align: "right" }),
    heading,
    block("rule", { x: safe.x, y: under, w: safe.w, h: 2 }, palette.tint, { grows: "right", label: "Rule" }),
    stars(stage, film.entry.rating, { x: safe.x, y: under + 44, w: safe.w, size: 58, color: palette.ink }),
    ...stack(
      [
        [small(stage, "date", "Date", watchedLine(stage, film.entry), { x: safe.x, y: 0, w: safe.w - thumb - 40 }, { size: 38, strong: true }), 0],
        [handle(stage, { x: safe.x, y: 0, w: safe.w - thumb - 40, size: 32 }), 6],
      ],
      { bottom: foot },
    ),
    poster(film.poster, { x: safe.x + safe.w - thumb, y: foot - thumb * 1.5, w: thumb, h: thumb * 1.5 }),
  ];
};

/** Full-colour still falling to black, title across it, facts in one centred column. */
export const nightfall: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const column = { x: safe.x, y: 0, w: safe.w };
  const { entry, details } = film;
  return [
    backdrop(film.still ?? film.poster, { x: 0, y: 0, w: stage.w, h: stage.h * (isWide(stage) ? 1 : 0.74) }, "plain", {
      fades: [isWide(stage) ? { edge: "bottom", reach: 1, solid: 0.42 } : { edge: "bottom", reach: isTall(stage) ? 0.68 : 0.9, solid: 0.24 }],
      crop: { y: 0.35 },
    }),
    ...stack(
      [
        [filmTitle(stage, entry.title, { x: safe.x, y: 0, w: safe.w, h: stage.h * 0.24 }, { align: "center", maxLines: 2 }), 0],
        [small(stage, "director", "Director", stage.show.credits ? director(stage, film) : null, column, { align: "center", size: 40 }), 26],
        [stars(stage, entry.rating, { ...column, size: 54, align: "center" }), 64],
        [small(stage, "date", "Date", watchedLine(stage, entry), column, { align: "center" }), 44],
        [small(stage, "facts", "Length", stage.show.credits && details?.runtime ? formatRuntime(details.runtime, stage.locale) : null, column, { align: "center", color: palette.dim }), 12],
        [handle(stage, { ...column, align: "center" }), 12],
      ],
      { bottom: safe.y + safe.h },
    ),
  ];
};

/** One tinted figure standing out of black, with the story told in the same colour. */
export const portrait: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { entry, details } = film;
  const art = wide
    ? { x: stage.w * 0.36, y: 0, w: stage.w * 0.64, h: stage.h }
    : { x: 0, y: 0, w: stage.w, h: stage.h * 0.68 };
  const measure = wide ? safe.w * 0.46 : safe.w * 0.86;
  const words = details?.tagline ?? (stage.show.credits && details?.cast.length ? say(stage, "With {cast}", { cast: details.cast.slice(0, 3).join(", ") }) : null);
  return [
    backdrop(film.still ?? film.poster, art, "tinted", {
      fades: wide
        ? [{ edge: "left", reach: 0.55, solid: 0.1 }, { edge: "bottom", reach: 0.3 }, { edge: "right", reach: 0.12 }]
        : [{ edge: "bottom", reach: 0.5, solid: 0.05 }, { edge: "left", reach: 0.2 }, { edge: "right", reach: 0.2 }, { edge: "top", reach: 0.2 }],
    }),
    ...stack(
      [
        [filmTitle(stage, entry.title, { x: safe.x, y: 0, w: measure, h: stage.h * (wide ? 0.4 : 0.22) }, { align: "stagger", maxLines: 3, color: palette.tint }), 0],
        [words ? passage(stage, words, { x: safe.x, y: 0, w: measure, h: 170 }, { id: "tagline", label: "Tagline", max: 40, min: 30, color: palette.tint }) : null, 36],
        [stars(stage, entry.rating, { x: safe.x, y: 0, w: safe.w, size: 46 }), 34],
        [small(stage, "date", "Date", watchedLine(stage, entry), { x: safe.x, y: 0, w: measure }, { color: palette.dim }), 30],
        [handle(stage, { x: safe.x, y: 0, w: measure }), 4],
      ],
      { bottom: safe.y + safe.h },
    ),
  ];
};

/** The poster itself, framed, in a room lit by its own colours. */
export const oneSheet: FilmTemplate = (stage, film) => {
  const { safe } = stage;
  const wide = isWide(stage);
  const posterH = wide ? safe.h : safe.h * (isTall(stage) ? 0.62 : 0.58);
  const posterW = (posterH * 2) / 3;
  const text = wide ? { x: safe.x + posterW + 90, w: safe.w - posterW - 90 } : { x: safe.x, w: safe.w };
  const align = wide ? "left" : "center";
  const at = { ...text, y: 0 };
  const below = [
    [filmTitle(stage, film.entry.title, { ...at, h: wide ? 380 : safe.h * 0.15 }, { align, maxLines: wide ? 3 : 2, maxSize: 190 }), 0],
    [small(stage, "director", "Director", stage.show.credits ? director(stage, film) : null, at, { align, size: 36 }), 26],
    [stars(stage, film.entry.rating, { ...at, size: 50, align }), 30],
    [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { align, color: stage.palette.dim }), 28],
    [handle(stage, { ...at, align }), 4],
  ] satisfies [Layer | null, number][];
  return [
    backdrop(film.poster, full(stage), "soft", { dim: 0.5, fades: [{ edge: "bottom", reach: 0.55 }] }),
    poster(film.poster, { x: wide ? safe.x : (stage.w - posterW) / 2, y: safe.y, w: posterW, h: posterH }, { radius: 20, shadow: true }),
    ...stack(below, wide ? { bottom: safe.y + safe.h } : { top: safe.y + posterH + 60 }),
  ];
};

/** The score as the picture. */
export const verdict: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { entry } = film;
  const score = entry.rating === null ? "—" : formatRating(entry.rating);
  const thumb = wide ? 260 : isTall(stage) ? 300 : 200;
  const textW = safe.w - thumb - 50;
  const foot = safe.y + safe.h;
  const figure = title(stage, score, { x: safe.x, y: safe.y, w: wide ? safe.w * 0.55 : safe.w, h: safe.h * (wide ? 0.5 : isTall(stage) ? 0.56 : 0.46) }, { maxSize: 1400, maxLines: 1, color: stage.drawn ? palette.ink : palette.tint, id: "score", label: "Score" });
  const figureW = stage.type.width(score, figure.face, figure.size);
  return [
    backdrop(film.still, full(stage), "tinted", { dim: 0.72, fades: [{ edge: "bottom", reach: 0.7, solid: 0.2 }] }),
    { ...figure, box: { ...figure.box, w: figureW } },
    small(stage, "scale", "Scale", say(stage, "out of 5"), wide ? { x: safe.x + figureW + 40, y: figure.box.y + figure.box.h - 48, w: 300 } : { x: safe.x, y: figure.box.y + figure.box.h + 30, w: safe.w }, { size: 40, color: stage.drawn ? palette.ink : palette.tint }),
    poster(film.poster, { x: safe.x + safe.w - thumb, y: foot - thumb * 1.5, w: thumb, h: thumb * 1.5 }),
    ...stack(
      [
        [filmTitle(stage, entry.title, { x: safe.x, y: 0, w: textW, h: thumb * 0.95 }, { maxLines: 3, maxSize: 150 }), 0],
        [small(stage, "director", "Director", stage.show.credits ? director(stage, film) : null, { x: safe.x, y: 0, w: textW }), 26],
        [small(stage, "date", "Date", watchedLine(stage, entry), { x: safe.x, y: 0, w: textW }, { color: palette.dim, size: 30 }), 4],
        [handle(stage, { x: safe.x, y: 0, w: textW }), 4],
      ],
      { bottom: foot },
    ),
  ];
};

/** An admission ticket cut from the film's colour. */
export const stub: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { entry, details } = film;
  const w = wide ? safe.w * 0.52 : isTall(stage) ? safe.w * 0.88 : safe.w * 0.7;
  const ticket = { x: (stage.w - w) / 2, y: safe.y, w, h: safe.h };
  const pad = isTall(stage) ? 48 : 36;
  const inner = insetBox(ticket, pad);
  const artH = ticket.h * 0.46;
  const tear = ticket.y + ticket.h * 0.8;
  const cell = (id: string, label: Message, name: Message, value: string | null, column: number, y: number) => {
    if (!value) return [];
    const at = { x: inner.x + (inner.w / 2) * column, y, w: inner.w / 2 - 16 };
    return [
      small(stage, `${id}-name`, label, say(stage, name), at, { size: 28, color: palette.onTint }),
      small(stage, id, label, value, { ...at, y: y + (isTall(stage) ? 40 : 34) }, { size: 34, strong: true, color: palette.onTint }),
    ];
  };
  const body = ticket.y + artH + pad;
  const heading = filmTitle(stage, entry.title, { x: inner.x, y: body, w: inner.w, h: ticket.h * 0.17 }, { maxLines: 2, maxSize: 170, color: palette.onTint, onColour: true });
  const row = heading.box.y + heading.box.h + 30;
  return [
    backdrop(film.still ?? film.poster, full(stage), "soft", { dim: 0.62 }),
    block("ticket", ticket, palette.tint, { radius: 28, notch: { y: tear - ticket.y, r: 30 }, label: "Ticket" }),
    poster(film.still ?? film.poster, { x: inner.x, y: inner.y, w: inner.w, h: artH - pad + pad / 2 }, { radius: 10 }),
    heading,
    ...cell("date", "Date", "Seen", stage.show.date ? formatDate(entry.watchedOn, stage.locale) : null, 0, row),
    ...cell("runtime", "Length", "Length", stage.show.credits && details?.runtime ? formatRuntime(details.runtime, stage.locale) : null, 1, row),
    ...perforation(stage, inner, tear),
    stars(stage, entry.rating, { x: inner.x, y: tear + (ticket.y + ticket.h - tear) / 2 - 26, w: inner.w, size: 52, color: palette.onTint }),
    handle(stage, { x: inner.x + inner.w / 2, y: tear + (ticket.y + ticket.h - tear) / 2 - 20, w: inner.w / 2, align: "right", color: palette.onTint }),
  ];
};

function perforation(stage: Stage, inner: { x: number; w: number }, y: number): Layer[] {
  const dash = 14;
  const count = Math.floor(inner.w / (dash * 2));
  return Array.from({ length: count }, (_, i) =>
    block(`tear-${i}`, { x: inner.x + i * dash * 2 + dash / 2, y: y - 2, w: dash, h: 4 }, stage.palette.onTint, { fixed: true, label: "Tear line" }),
  );
}

/** Still above, a solid field of its colour below. */
export const halves: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const split = wide ? stage.w * 0.5 : stage.h * 0.5;
  const field = wide ? { x: split, y: 0, w: stage.w - split, h: stage.h } : { x: 0, y: split, w: stage.w, h: stage.h - split };
  const text = wide ? { x: split + 64, w: stage.w - split - 64 - safe.x } : { x: safe.x, w: safe.w };
  const head = wide ? safe.y : split + 64;
  const at = { ...text, y: 0 };
  const below = stack(
    [
      [stars(stage, film.entry.rating, { ...at, size: 56, color: palette.onTint }), 0],
      [small(stage, "director", "Director", stage.show.credits ? director(stage, film) : null, at, { color: palette.onTint, strong: true, size: 36 }), 26],
      [small(stage, "date", "Date", watchedLine(stage, film.entry), at, { color: palette.onTint }), 2],
      [handle(stage, { ...at, color: palette.onTint }), 2],
    ],
    { bottom: safe.y + safe.h },
  );
  const room = (below[0]?.box.y ?? safe.y + safe.h) - head - 40;
  return [
    backdrop(film.still ?? film.poster, wide ? { x: 0, y: 0, w: split, h: stage.h } : { x: 0, y: 0, w: stage.w, h: split }, "plain"),
    block("field", field, palette.tint, { fixed: true, label: "Colour field" }),
    filmTitle(stage, film.entry.title, { ...text, y: head, h: Math.min(room, (safe.y + safe.h - head) * 0.55) }, { align: "stagger", maxLines: 3, color: palette.onTint, onColour: true }),
    ...below,
  ];
};

/** The poster edge to edge, closed by its billing block. */
export const billing: FilmTemplate = (stage, film) => {
  const { safe, palette } = stage;
  const { details, entry } = film;
  const credits = [
    details?.directors.length ? say(stage, "a film by {names}", { names: names(stage, details.directors) }) : null,
    details?.cast.length ? say(stage, "with {cast}", { cast: details.cast.slice(0, 5).join(", ") }) : null,
  ].filter(Boolean).join(", ");
  const column = { x: safe.x, y: 0, w: safe.w };
  return [
    backdrop(film.poster ?? film.still, full(stage), "plain", { crop: { y: 0.3 }, fades: [{ edge: "bottom", reach: 0.48, solid: 0.6 }] }),
    ...stack(
      [
        [stars(stage, entry.rating, { ...column, size: 64, align: "center" }), 0],
        [stage.show.credits && credits ? passage(stage, stage.head.caps ? credits.toLocaleUpperCase() : credits, { ...column, h: 170 }, { id: "credits", label: "Credits", max: 40, min: 28, leading: 1.2, align: "center", face: { ...stage.head, weight: 400 } }) : null, 40],
        [small(stage, "date", "Date", watchedLine(stage, entry), column, { align: "center", color: palette.dim }), 28],
        [handle(stage, { ...column, align: "center" }), 4],
      ],
      { bottom: safe.y + safe.h },
    ),
  ];
};
