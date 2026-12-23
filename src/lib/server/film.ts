import "server-only";
import type { FilmDetails, FilmRef } from "@/lib/film/types";
import { slugify } from "@/lib/film/slug";
import { withMoreArt } from "./artwork";
import { getFilmPage, resolveShortLink } from "./letterboxd";

/** Details from the film's public page. TMDB is asked by the browser, with the reader's own key: see `lib/tmdb.ts`. */
export async function findFilm(ref: FilmRef, uri: string | null): Promise<FilmDetails | null> {
  const film = await lookUp(ref, uri);
  return film && withMoreArt(film);
}

async function lookUp(ref: FilmRef, uri: string | null): Promise<FilmDetails | null> {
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
