import type { FilmSubject, Layer, SetSubject, Stage } from "../types";
import * as film from "./film";
import * as objects from "./objects";
import * as quote from "./quote";
import * as review from "./review";
import * as set from "./set";

/** A `review` layout suits any film: it falls back on the tagline. A `quote` layout is nothing without a review. */
export type SubjectKind = "film" | "quote" | "review" | "set";
type Build<S> = (stage: Stage, subject: S) => (Layer | null)[];

const FILM = {
  marquee: { kind: "film", name: "Marquee", build: film.marquee },
  framed: { kind: "film", name: "Framed", build: objects.framed },
  glass: { kind: "film", name: "Glass", build: objects.glass },
  nightfall: { kind: "film", name: "Nightfall", build: film.nightfall },
  titleCard: { kind: "film", name: "Title card", build: objects.titleCard },
  portrait: { kind: "film", name: "Portrait", build: film.portrait },
  oneSheet: { kind: "film", name: "One-sheet", build: film.oneSheet },
  billing: { kind: "film", name: "Billing", build: film.billing },
  spine: { kind: "film", name: "Spine", build: objects.spine },
  strip: { kind: "film", name: "Film strip", build: objects.strip },
  slate: { kind: "film", name: "Slate", build: objects.slate },
  tape: { kind: "film", name: "Tape", build: objects.tape },
  stub: { kind: "film", name: "Ticket", build: film.stub },
  receipt: { kind: "film", name: "Receipt", build: objects.receipt },
  instant: { kind: "film", name: "Instant", build: objects.instant },
  seats: { kind: "film", name: "Seats", build: objects.seats },
  verdict: { kind: "film", name: "Verdict", build: film.verdict },
  halves: { kind: "film", name: "Halves", build: film.halves },
  round: { kind: "film", name: "Round", build: objects.round },
  subtitle: { kind: "quote", name: "Subtitle", build: objects.subtitle },
  shout: { kind: "quote", name: "Shout", build: quote.shout },
  column: { kind: "quote", name: "Column", build: quote.column },
  classic: { kind: "review", name: "Classic", build: review.classic },
  editorial: { kind: "review", name: "Editorial", build: review.editorial },
  focused: { kind: "review", name: "Focused", build: review.focused },
  minimal: { kind: "review", name: "Minimal", build: review.minimal },
  beside: { kind: "review", name: "Beside", build: review.beside },
  magazine: { kind: "review", name: "Magazine", build: review.magazine },
  cinematic: { kind: "review", name: "Cinematic", build: review.cinematic },
  vibrant: { kind: "review", name: "Vibrant", build: review.vibrant },
  duotone: { kind: "review", name: "Duotone", build: review.duotone },
  gazette: { kind: "review", name: "Gazette", build: review.gazette },
  filmPage: { kind: "review", name: "Film page", build: review.filmPage },
  wrapped: { kind: "review", name: "Wrapped", build: review.wrapped },
} satisfies Record<string, { kind: SubjectKind; name: string; build: Build<FilmSubject> }>;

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

export const templateIds = (kind: SubjectKind) =>
  (Object.keys(TEMPLATES) as TemplateId[]).filter((id) => TEMPLATES[id].kind === kind);

export const isSetTemplate = (id: TemplateId): id is SetTemplateId => id in SET;

export const filmCard = (id: FilmTemplateId, subject: FilmSubject) => (stage: Stage) => FILM[id].build(stage, subject);
export const setCard = (id: SetTemplateId, subject: SetSubject) => (stage: Stage) => SET[id].build(stage, subject);
