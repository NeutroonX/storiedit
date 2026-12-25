import type { FilmSubject, Layer, SetSubject, Stage } from "../types";
import * as film from "./film";
import * as objects from "./objects";
import * as quote from "./quote";
import * as review from "./review";
import * as set from "./set";

/** A `film` layout has no place for a review, a `review` layout can do with or without, and a `quote` layout is nothing without one. */
export type SubjectKind = "film" | "quote" | "review" | "set";
/** What a layout is built around, for finding it in the studio. */
export type StyleGroup = "simple" | "title" | "poster" | "object";
/** Which of the film's pictures a layout shows. */
export type Shows = "still" | "poster" | "both";
type Build<S> = (stage: Stage, subject: S) => (Layer | null)[];

const FILM = {
  marquee: { kind: "film", group: "title", shows: "both", name: "Marquee", build: film.marquee },
  nightfall: { kind: "film", group: "title", shows: "still", name: "Nightfall", build: film.nightfall },
  titleCard: { kind: "film", group: "title", shows: "still", name: "Title card", build: objects.titleCard },
  portrait: { kind: "film", group: "title", shows: "still", name: "Portrait", build: film.portrait },
  halves: { kind: "film", group: "title", shows: "still", name: "Halves", build: film.halves },
  verdict: { kind: "film", group: "title", shows: "both", name: "Verdict", build: film.verdict },
  round: { kind: "film", group: "title", shows: "still", name: "Round", build: objects.round },
  framed: { kind: "film", group: "poster", shows: "both", name: "Framed", build: objects.framed },
  glass: { kind: "film", group: "poster", shows: "poster", name: "Glass", build: objects.glass },
  oneSheet: { kind: "film", group: "poster", shows: "poster", name: "One-sheet", build: film.oneSheet },
  billing: { kind: "film", group: "poster", shows: "poster", name: "Billing", build: film.billing },
  stub: { kind: "film", group: "object", shows: "still", name: "Ticket", build: film.stub },
  receipt: { kind: "film", group: "object", shows: "still", name: "Receipt", build: objects.receipt },
  instant: { kind: "film", group: "object", shows: "still", name: "Instant", build: objects.instant },
  tape: { kind: "film", group: "object", shows: "still", name: "Tape", build: objects.tape },
  strip: { kind: "film", group: "object", shows: "still", name: "Film strip", build: objects.strip },
  slate: { kind: "film", group: "object", shows: "still", name: "Slate", build: objects.slate },
  seats: { kind: "film", group: "object", shows: "still", name: "Seats", build: objects.seats },
  spine: { kind: "film", group: "object", shows: "poster", name: "Spine", build: objects.spine },
  justReview: { kind: "quote", group: "simple", shows: "still", name: "Just the review", build: review.justReview },
  classic: { kind: "review", group: "simple", shows: "still", name: "Classic", build: review.classic },
  editorial: { kind: "review", group: "simple", shows: "still", name: "Editorial", build: review.editorial },
  minimal: { kind: "review", group: "simple", shows: "still", name: "Minimal", build: review.minimal },
  focused: { kind: "review", group: "simple", shows: "still", name: "Focused", build: review.focused },
  column: { kind: "quote", group: "simple", shows: "both", name: "Column", build: quote.column },
  subtitle: { kind: "quote", group: "simple", shows: "still", name: "Subtitle", build: objects.subtitle },
  floating: { kind: "review", group: "poster", shows: "both", name: "Floating poster", build: review.floating },
  beside: { kind: "review", group: "poster", shows: "both", name: "Beside", build: review.beside },
  magazine: { kind: "review", group: "title", shows: "still", name: "Magazine", build: review.magazine },
  cinematic: { kind: "review", group: "title", shows: "still", name: "Cinematic", build: review.cinematic },
  vibrant: { kind: "review", group: "title", shows: "still", name: "Vibrant", build: review.vibrant },
  duotone: { kind: "review", group: "title", shows: "still", name: "Duotone", build: review.duotone },
  wrapped: { kind: "review", group: "title", shows: "still", name: "Wrapped", build: review.wrapped },
  filmPage: { kind: "review", group: "title", shows: "still", name: "Film page", build: review.filmPage },
  shout: { kind: "quote", group: "title", shows: "both", name: "Shout", build: quote.shout },
  gazette: { kind: "review", group: "object", shows: "still", name: "Gazette", build: review.gazette },
} satisfies Record<string, { kind: SubjectKind; group: StyleGroup; shows: Shows; name: string; build: Build<FilmSubject> }>;

const SET = {
  deck: { kind: "set", name: "Deck", build: set.deck },
  contact: { kind: "set", name: "Contact sheet", build: set.contact },
  rail: { kind: "set", name: "Rail", build: set.rail },
  shelf: { kind: "set", name: "Shelf", build: set.shelf },
  wall: { kind: "set", name: "Wall", build: set.wall },
} satisfies Record<string, { kind: SubjectKind; name: string; build: Build<SetSubject> }>;

export type FilmTemplateId = keyof typeof FILM;
export type SetTemplateId = keyof typeof SET;
export type TemplateId = FilmTemplateId | SetTemplateId;

export const TEMPLATES: Record<TemplateId, { kind: SubjectKind; name: string }> = { ...FILM, ...SET };

const GROUPS: Record<StyleGroup, string> = { simple: "Simple", poster: "With the poster", title: "Big title", object: "Made to look like something" };

/** The film layouts that show a review, or those that do without, sorted by what they are built around. */
export function stylesFor(review: boolean, hasWords = true): { name: string; ids: FilmTemplateId[] }[] {
  const kinds: SubjectKind[] = !review ? ["film", "review"] : hasWords ? ["review", "quote"] : ["review"];
  const order: StyleGroup[] = review ? ["poster", "simple", "title", "object"] : ["title", "poster", "object", "simple"];
  const ids = (Object.keys(FILM) as FilmTemplateId[]).filter((id) => kinds.includes(FILM[id].kind));
  return order.map((group) => ({ name: GROUPS[group], ids: ids.filter((id) => FILM[id].group === group) }));
}

/** Whether a layout shows the film's poster. Some are only its still and words. */
export const showsPoster = (id: TemplateId) => isSetTemplate(id) || FILM[id].shows !== "still";
export const showsStill = (id: TemplateId) => !isSetTemplate(id) && FILM[id].shows !== "poster";

export const templateIds = (kind: SubjectKind) =>
  (Object.keys(TEMPLATES) as TemplateId[]).filter((id) => TEMPLATES[id].kind === kind);

export const isSetTemplate = (id: TemplateId): id is SetTemplateId => id in SET;

export const filmCard = (id: FilmTemplateId, subject: FilmSubject) => (stage: Stage) => FILM[id].build(stage, subject);
export const setCard = (id: SetTemplateId, subject: SetSubject) => (stage: Stage) => SET[id].build(stage, subject);
