export type MediaType = "movie" | "tv";

export interface FilmRef {
  title: string;
  year: number | null;
  /** Letterboxd film slug, when known. */
  slug: string | null;
  tmdbId: number | null;
  tmdbType: MediaType | null;
}

export type CrewRole = "writer" | "cinematography" | "editor" | "composer";

/** What a film's public page adds, for looking back on a whole year. */
export interface FilmFacts {
  countries: string[];
  /** The main language it is spoken in. */
  language: string | null;
  /** What members give it on average, out of five, and how many of them rated it. */
  average: number | null;
  ratings: number | null;
  /** Billed names, further down than `cast` goes. */
  actors: string[];
  /** Who wrote, shot, cut and scored it. */
  crew: Record<CrewRole, string[]>;
  studios: string[];
}

export interface FilmDetails extends FilmRef {
  poster: string | null;
  backdrop: string | null;
  tagline: string | null;
  runtime: number | null;
  directors: string[];
  genres: string[];
  cast: string[];
  /** Alternative art offered in the studio. */
  posters: string[];
  backdrops: string[];
  /** The title's own lettering, on a clear ground. */
  logos: string[];
  imdbId: string | null;
  /** Absent when TMDB answered. */
  facts?: FilmFacts;
}

export interface DiaryEntry extends FilmRef {
  id: string;
  /** ISO calendar date, no time zone. */
  watchedOn: string | null;
  rating: number | null;
  rewatch: boolean;
  liked: boolean;
  review: string | null;
  poster: string | null;
  /** Short link from a Letterboxd export, resolved on demand. */
  uri: string | null;
}

export interface Library {
  username: string;
  /** What they call themselves on Letterboxd. Only an export says, and those opened before this was read have none. */
  name?: string | null;
  source: "feed" | "export";
  entries: DiaryEntry[];
}

/** One stable key per film, so details fetched once are reused by every entry. */
export function filmKey(film: FilmRef): string {
  if (film.tmdbId) return `tmdb:${film.tmdbType ?? "movie"}:${film.tmdbId}`;
  if (film.slug) return `lb:${film.slug}`;
  return `t:${film.title.toLowerCase()}:${film.year ?? ""}`;
}
