import "server-only";
import type { FilmDetails, FilmRef } from "@/lib/film/types";
import { slugify } from "@/lib/film/slug";
import { withMoreArt } from "./artwork";
import { getFilmPage, resolveShortLink } from "./letterboxd";
import { getTmdbFilm, hasTmdb, matchTmdb } from "./tmdb";

/** Details from TMDB when a key is configured, otherwise the film's public page. */
export async function findFilm(ref: FilmRef, uri: string | null): Promise<FilmDetails | null> {
  const film = await lookUp(ref, uri);
  return film && withMoreArt(film);
}

async function lookUp(ref: FilmRef, uri: string | null): Promise<FilmDetails | null> {
  if (hasTmdb()) {
    const id = ref.tmdbId ?? (await matchTmdb(ref.title, ref.year).catch(() => null));
    const film = id ? await getTmdbFilm(id, ref.tmdbType ?? "movie") : null;
    if (film) return { ...film, slug: ref.slug };
  }

  const slug = ref.slug ?? (uri ? await resolveShortLink(uri).catch(() => null) : null);
  if (slug) return getFilmPage(slug);
  return guessFilmPage(ref.title, ref.year);
}

/**
 * Slugs are the title alone, or title plus year when an older film already had it.
 * The title alone is far more common, so it is asked for first.
 * A guess only counts when the page's own year agrees with the one asked for.
 */
export async function guessFilmPage(title: string, year: number | null): Promise<FilmDetails | null> {
  const base = slugify(title);
  if (!base) return null;
  for (const slug of year ? [base, `${base}-${year}`] : [base]) {
    const film = await getFilmPage(slug);
    if (film && (!year || film.year === year)) return film;
  }
  return null;
}
