import { t } from "@/lib/words";
import type { Box, Layer, SetSubject, Stage } from "../types";
import { backdrop, block, formatRating, handle, isTall, isWide, poster, small, title, turned } from "./parts";

type SetTemplate = (stage: Stage, set: SetSubject) => (Layer | null)[];

/** Column count that gives 2:3 posters the largest size inside the area. */
export function gridFor(count: number, area: { w: number; h: number }, gap: number) {
  let best = { columns: 1, w: 0 };
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const w = Math.min((area.w - gap * (columns - 1)) / columns, ((area.h - gap * (rows - 1)) / rows) * (2 / 3));
    if (w > best.w) best = { columns, w };
  }
  return best;
}

function posterGrid(set: SetSubject, area: Box, gap: number, radius: number): (Layer | null)[] {
  const films = set.films.filter((film) => film.poster);
  const { columns, w } = gridFor(films.length, area, gap);
  const h = w * 1.5;
  const rows = Math.ceil(films.length / columns);
  const top = area.y + (area.h - rows * h - (rows - 1) * gap) / 2;
  return films.map((film, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, films.length - row * columns);
    const left = area.x + (area.w - inRow * w - (inRow - 1) * gap) / 2;
    return poster(film.poster, { x: left + (i % columns) * (w + gap), y: top + row * (h + gap), w, h }, { id: `film-${i}`, radius });
  });
}

export const contact: SetTemplate = (stage, set) => {
  const { safe } = stage;
  const heading = title(stage, set.title, { x: safe.x, y: safe.y, w: safe.w, h: safe.h * 0.16 }, { maxLines: 2, maxSize: 200 });
  const top = heading.box.y + heading.box.h + 50;
  return [
    backdrop(set.films[0]?.poster ?? null, { x: 0, y: 0, w: stage.w, h: stage.h }, "soft", { dim: 0.7 }),
    heading,
    ...posterGrid(set, { x: safe.x, y: top, w: safe.w, h: safe.y + safe.h - 70 - top }, 18, 10),
    handle(stage, { x: safe.x, y: safe.y + safe.h - 40, w: safe.w }),
  ];
};

/** Numbered list down the page, posters running off the right edge. */
export const rail: SetTemplate = (stage, set) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const { films } = set;
  const heading = title(stage, set.title, { x: safe.x, y: wide ? safe.y + safe.h * 0.52 : safe.y, w: wide ? safe.w * 0.4 : safe.w, h: safe.h * (wide ? 0.38 : 0.15) }, { align: "stagger", maxLines: 2, color: palette.tint });
  const top = wide ? safe.y : heading.box.y + heading.box.h + 56;
  const bottom = safe.y + safe.h - (wide ? 0 : 60);
  const gap = films.length > 6 ? 12 : 20;
  const h = (bottom - top - gap * (films.length - 1)) / films.length;
  const thumbW = Math.min(wide ? 300 : 360, h * 1.7);
  const thumbX = stage.w - thumbW;
  const left = wide ? stage.w * 0.52 : safe.x;
  const figure = Math.min(120, h * 0.62);
  // Two lines of print need this much; a long list keeps the names and drops the details.
  const roomy = h >= 100;

  return [
    wide ? backdrop(set.films[0]?.poster ?? null, { x: 0, y: 0, w: stage.w * 0.55, h: stage.h }, "tinted", { crop: { y: 0.3 }, fades: [{ edge: "right", reach: 0.6 }, { edge: "bottom", reach: 0.75, solid: 0.5 }] }) : null,
    heading,
    ...films.flatMap((film, i) => {
      const y = top + i * (h + gap);
      const textX = left + figure * 1.25;
      const at = { x: textX, w: thumbX - textX - 28 };
      const number = title(stage, String(i + 1).padStart(2, "0"), { x: left, y: y + h / 2 - figure * 0.45, w: figure * 1.1, h: figure }, { maxLines: 1, maxSize: figure, color: palette.tint, id: `number-${i}`, label: "Number" });
      return [
        number,
        small(stage, `name-${i}`, "Film", film.title, { ...at, y: y + h / 2 - (roomy ? (isTall(stage) ? 58 : 50) : 22) }, { strong: true, size: roomy ? 38 : 32 }),
        small(stage, `meta-${i}`, "Year and rating", roomy ? [film.year, stage.show.rating && film.rating !== null ? t("rated {rating}", { rating: formatRating(film.rating) }) : null].filter(Boolean).join(", ") : null, { ...at, y: y + h / 2 }, { size: 30, color: palette.dim }),
        poster(film.poster, { x: thumbX, y, w: thumbW + 24, h }, { id: `film-${i}`, radius: 18 }),
      ];
    }),
    handle(stage, { x: safe.x, y: safe.y + safe.h - 40, w: safe.w * 0.4 }),
  ];
};

/** Posters edge to edge with the headline cut into them. */
export const wall: SetTemplate = (stage, set) => {
  const { safe, palette } = stage;
  const films = set.films.filter((film) => film.poster);
  const columns = isWide(stage) ? 6 : 3;
  const w = stage.w / columns;
  const h = w * 1.5;
  const rows = Math.ceil(stage.h / h);
  const cells = films.length
    ? Array.from({ length: columns * rows }, (_, i) => poster(films[i % films.length].poster, { x: (i % columns) * w, y: Math.floor(i / columns) * h, w, h }, { id: `film-${i}`, radius: 0 }))
    : [];
  const heading = title(stage, set.title, { x: safe.x, y: 0, w: safe.w, h: safe.h * 0.32 }, { align: "stagger", maxLines: 3, color: palette.tint });
  const y = safe.y + safe.h - heading.box.h - (isTall(stage) ? 90 : 70);
  return [
    ...cells.map((cell) => cell && { ...cell, fixed: true }),
    block("shade", { x: 0, y: 0, w: stage.w, h: stage.h }, palette.ground, { fixed: true, label: "Shade", veil: { from: 0.25, to: 1 } }),
    { ...heading, box: { ...heading.box, y } },
    handle(stage, { x: safe.x, y: safe.y + safe.h - 40, w: safe.w, color: palette.ink }),
  ];
};

/** Posters fanned like a hand of cards, the first on top. */
export const deck: SetTemplate = (stage, set) => {
  const { safe, palette } = stage;
  const wide = isWide(stage);
  const films = set.films.filter((film) => film.poster).slice(0, 5);
  const area = wide ? { x: safe.x + safe.w * 0.48, y: safe.y, w: safe.w * 0.52, h: safe.h } : { ...safe, h: safe.h * 0.74 };
  const h = Math.min(area.h * 0.8, area.w * 0.84);
  const w = (h * 2) / 3;
  const middle = { x: area.x + area.w / 2, y: area.y + area.h * 0.52 };
  const step = films.length > 1 ? Math.min(9, 26 / (films.length - 1)) : 0;
  const text = wide ? { x: safe.x, w: safe.w * 0.42 } : { x: safe.x, w: safe.w };
  const heading = title(stage, set.title, { ...text, y: 0, h: safe.h * (wide ? 0.4 : 0.14) }, { align: wide ? "left" : "center", maxLines: wide ? 3 : 2, color: palette.ink });
  return [
    backdrop(set.films[0]?.poster ?? null, { x: 0, y: 0, w: stage.w, h: stage.h }, "soft", { dim: 0.35, fades: [{ edge: "bottom", reach: 0.5 }] }),
    ...films
      .map((film, i) => {
        // 0 sits upright; the rest open to alternate sides.
        const side = i === 0 ? 0 : i % 2 ? Math.ceil(i / 2) : -i / 2;
        // Each step back also rises a little, or its lower corner would show beneath the first.
        const card = poster(film.poster, { x: middle.x - w / 2, y: middle.y - h / 2 - Math.abs(side) * h * 0.045, w, h }, { id: `film-${i}`, radius: 34, shadow: true });
        return turned([card], side * step, { x: middle.x, y: middle.y + h * 0.75 })[0];
      })
      .reverse(),
    { ...heading, box: { ...heading.box, y: safe.y + safe.h - heading.box.h - 76 } },
    handle(stage, { ...text, y: safe.y + safe.h - 42, align: wide ? "left" : "center" }),
  ];
};

/** A shelf of cases seen from the side. */
export const shelf: SetTemplate = (stage, set) => {
  const { safe, palette } = stage;
  const { films } = set;
  const heading = title(stage, set.title, { x: safe.x, y: safe.y, w: safe.w, h: safe.h * 0.15 }, { maxLines: 2, maxSize: 190, color: palette.tint });
  const top = heading.box.y + heading.box.h + 60;
  const board = safe.y + safe.h - 84;
  const gap = 10;
  const w = Math.min(isWide(stage) ? 170 : 150, (safe.w - gap * (films.length - 1)) / films.length);
  const start = safe.x + (safe.w - films.length * w - gap * (films.length - 1)) / 2;
  return [
    heading,
    ...films.flatMap((film, i) => {
      // Cases differ a little in height, as they do on a real shelf.
      const h = (board - top) * (1 - ((i * 37) % 5) * 0.025);
      const box = { x: start + i * (w + gap), y: board - h, w, h };
      const size = w * 0.42;
      const flat = small(stage, `name-${i}`, "Film", film.title, { x: 0, y: 0, w: h - 70 }, { strong: true, size: size / (isTall(stage) ? 1.2 : 1) })!;
      const spine = poster(film.poster, box, { id: `film-${i}`, radius: 8 });
      return [
        spine && { ...spine, dim: 0.5, crop: { x: 0.5, y: 0.35, zoom: 1.2 } },
        { ...flat, rotate: -90, box: { ...flat.box, x: box.x + w / 2 - flat.box.w / 2, y: box.y + h / 2 - flat.box.h / 2 } },
      ];
    }),
    block("board", { x: 0, y: board, w: stage.w, h: 14 }, palette.tint, { fixed: true, label: "Shelf" }),
    handle(stage, { x: safe.x, y: board + 36, w: safe.w }),
  ];
};
