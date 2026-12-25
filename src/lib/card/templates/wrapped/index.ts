import type { FormatId } from "../../types";
import { composeScene } from "../../scene";
import { PLAIN } from "../../style";
import { closing, credits, summary, topFive, yearPoster } from "./finale";
import { against, extremes, gem, kind, ratings, words } from "./opinions";
import { belowMark, called, mark, signature, tintOf, type Show, type Who, type WrappedSlide } from "./parts";
import { actor, crew, director } from "./people";
import { genres, travel } from "./taste";
import { world } from "./world";
import { calendar, colours, ends, filmCount, hours, intro } from "./year";

export { called };
export type { Show, Who, WrappedSlide };

const SLIDES = [
  intro, filmCount, calendar, ends, hours, colours, ratings, words, travel, genres, world,
  director, actor, crew, against, gem, extremes, kind, topFive, yearPoster, credits, summary,
] as const;

/** The year from first to last slide, each under the mark and signed. What the diary cannot fill is left out. */
export const wrappedSlides = (show: Show): WrappedSlide[] =>
  SLIDES.flatMap((make) => {
    const slide = make(show);
    if (!slide) return [];
    const { build, signed } = slide;
    return {
      ...slide,
      build(stage) {
        const under = belowMark(stage);
        return [...build(under), ...(signed === false ? [] : signature(under, show, signed)), ...mark(stage, show.site)];
      },
    };
  });

/** What the short film shows as long as there is room, the most wanted first. */
const WANTED = ["intro", "films", "top", "genres", "world", "hours", "kind", "director", "gem", "ratings", "actor", "travel", "colours", "against"];
/** Seconds one Instagram story may last, with a few to spare, and what each slide gives up for that. */
const [LONGEST, TRIM] = [58, 1];

/** The year as a film that fits into one story: the best slides in their own order, each a little shorter, and a card that says where it was made. */
export function trailer(show: Show, slides: WrappedSlide[]): WrappedSlide[] {
  const end = closing(show);
  let room = LONGEST - end.seconds;
  const chosen = new Set<string>();
  for (const id of WANTED) {
    const seconds = (slides.find((slide) => slide.id === id)?.seconds ?? Infinity) - TRIM;
    if (seconds > room) continue;
    room -= seconds;
    chosen.add(id);
  }
  return [...slides.filter(({ id }) => chosen.has(id)).map((slide) => ({ ...slide, seconds: slide.seconds - TRIM })), end];
}

/** A slide in the colour of its film, ready to be drawn. `detail` is its longest side in real pixels. */
export const wrappedScene = (show: Show, { build, lit, voices, seconds }: WrappedSlide, { detail, format = "story" }: { detail?: number; format?: FormatId } = {}) =>
  composeScene({ ...PLAIN, format, tint: tintOf(show, lit), logo: null, handle: null }, build, { detail, voices, seconds });
