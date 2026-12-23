import type { DiaryEntry, FilmDetails, FilmRef } from "./types";

/** A film chosen outside the diary: nothing logged, so nothing is claimed about it. */
export function entryFromFilm(film: FilmRef & { poster: string | null }): DiaryEntry {
  const { title, year, slug, tmdbId, tmdbType, poster } = film;
  return {
    id: `film-${tmdbId ?? slug ?? title}`,
    title, year, slug, tmdbId, tmdbType, poster,
    watchedOn: null, rating: null, rewatch: false, liked: false, review: null, uri: null,
  };
}

/** The line beneath a title on a poster: who made it, and when. */
export const creditOf = (film: FilmRef, details: FilmDetails | null | undefined) =>
  [details?.directors[0], film.year].filter(Boolean).join(", ");

export const bestPoster = (entry: DiaryEntry, details: FilmDetails | null | undefined) => details?.poster ?? entry.poster;
