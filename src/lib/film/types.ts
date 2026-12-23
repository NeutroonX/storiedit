export type MediaType = "movie" | "tv";

export interface FilmRef {
  title: string;
  year: number | null;
  /** Letterboxd film slug, when known. */
  slug: string | null;
  tmdbId: number | null;
  tmdbType: MediaType | null;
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
  source: "feed" | "export";
  entries: DiaryEntry[];
}

/** One stable key per film, so details fetched once are reused by every entry. */
export function filmKey(film: FilmRef): string {
  if (film.tmdbId) return `tmdb:${film.tmdbType ?? "movie"}:${film.tmdbId}`;
  if (film.slug) return `lb:${film.slug}`;
  return `t:${film.title.toLowerCase()}:${film.year ?? ""}`;
}
