import { fitHeadline, passage } from "../text";
import type { FilmSubject, Layer, Stage } from "../types";
import { backdrop, director, handle, isWide, poster, small, stack, stars, title } from "./parts";

type QuoteTemplate = (stage: Stage, film: FilmSubject) => (Layer | null)[];

function filmRow(stage: Stage, film: FilmSubject): (Layer | null)[] {
  const { safe, palette } = stage;
  const w = 132;
  const text = { x: safe.x + (film.poster ? w + 32 : 0), y: 0, w: safe.w - (film.poster ? w + 32 : 0) };
  const foot = safe.y + safe.h;
  return [
    poster(film.poster, { x: safe.x, y: foot - w * 1.5, w, h: w * 1.5 }, { radius: 10 }),
    ...stack(
      [
        [stars(stage, film.entry.rating, { ...text, size: 36 }), 0],
        [small(stage, "film", "Film", film.entry.title, text, { strong: true, size: 38 }), 14],
        [small(stage, "director", "Director", stage.show.credits ? director(stage, film) : null, text, { color: palette.dim }), 0],
        [handle(stage, text), 0],
      ],
      { bottom: foot },
    ),
  ];
}

/** The review as the poster's headline. Longer lines fall back to a set passage. */
export const shout: QuoteTemplate = (stage, film) => {
  const { safe } = stage;
  const area = { x: safe.x, y: safe.y, w: safe.w, h: safe.h - 280 };
  const words = stage.words.quote?.text ?? film.quote ?? "";
  const probe = fitHeadline(stage.type, words, stage.head, area, { maxLines: 9, maxSize: 360, leading: 1.02, tracking: 0 });
  const quote = probe.size >= 84
    ? title(stage, words, area, { maxLines: 9, maxSize: 360, id: "quote", label: "Quote" })
    : passage(stage, words, area, { id: "quote", label: "Quote", face: stage.head, max: 84, min: 24, leading: 1.14 });
  return [
    backdrop(film.still ?? film.poster, { x: 0, y: 0, w: stage.w, h: stage.h }, "tinted", { dim: 0.6, fades: [{ edge: "bottom", reach: 0.4, solid: 0.3 }] }),
    quote,
    ...filmRow(stage, film),
  ];
};

/** A still, then the review set to be read. */
export const column: QuoteTemplate = (stage, film) => {
  const { safe } = stage;
  const wide = isWide(stage);
  const art = wide ? { x: stage.w * 0.5, y: 0, w: stage.w * 0.5, h: stage.h } : { x: 0, y: 0, w: stage.w, h: stage.h * 0.42 };
  const top = wide ? safe.y : art.h - 40;
  const area = { x: safe.x, y: top, w: wide ? safe.w * 0.5 : safe.w, h: safe.y + safe.h - 280 - top };
  return [
    backdrop(film.still ?? film.poster, art, "plain", { fades: wide ? [{ edge: "left", reach: 0.6 }] : [{ edge: "bottom", reach: 0.6 }] }),
    passage(stage, film.quote ?? "", area, { id: "quote", label: "Quote", max: 66, min: 24, leading: 1.36, anchor: "bottom", face: stage.head.caps ? stage.strong : { ...stage.head, weight: 500 } }),
    ...filmRow(stage, film),
  ];
};
