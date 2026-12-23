import type { DiaryEntry, FilmDetails, FilmRef, MediaType } from "@/lib/film/types";
import { useTmdbKey } from "@/lib/store/tmdb-key";

/**
 * TMDB, asked straight from the browser with the reader's own key. Our server never sees the key,
 * so it cannot be logged, cached or handed to anyone else there.
 */
const API = "https://api.themoviedb.org/3";
const IMAGES = "https://image.tmdb.org/t/p";

export class TmdbError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** The short "API key" and the long "read access token" both work. */
const SHORT = /^[0-9a-f]{32}$/i;
const LONG = /^[\w-]+\.[\w-]+\.[\w-]+$/;
export const looksLikeKey = (key: string) => SHORT.test(key) || LONG.test(key);

async function ask<T>(key: string, path: string, params: Record<string, string> = {}, signal?: AbortSignal): Promise<T> {
  const query = new URLSearchParams(params);
  const headers: Record<string, string> = { accept: "application/json" };
  // TMDB takes the short kind only in the address.
  if (SHORT.test(key)) query.set("api_key", key);
  else headers.authorization = `Bearer ${key}`;
  let res: Response;
  try {
    // Nothing is left behind in the browser's cache, and TMDB is not told which page asked.
    res = await fetch(`${API}${path}?${query}`, { headers, signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new TmdbError("TMDB could not be reached. Try again.", 0);
  }
  if (!res.ok) throw new TmdbError(res.status === 401 ? "TMDB did not accept this key." : "TMDB could not be reached. Try again.", res.status);
  return (await res.json()) as T;
}

/** Asks TMDB whether a key works. Throws when it does not. */
export async function checkKey(key: string): Promise<void> {
  if (!looksLikeKey(key)) throw new TmdbError("That does not look like a TMDB key. Copy it again from your TMDB settings.", 0);
  await ask(key, "/authentication");
}

const usableKey = () => {
  const { key, refused } = useTmdbKey.getState();
  return refused ? null : key;
};

/** Runs `work` with the reader's key. Null without one, or when TMDB turns it down. */
async function withKey<T>(work: (key: string) => Promise<T>): Promise<T | null> {
  const key = usableKey();
  if (!key) return null;
  try {
    return await work(key);
  } catch (error) {
    if (!(error instanceof TmdbError) || error.status !== 401) throw error;
    if (useTmdbKey.getState().key === key) useTmdbKey.getState().refuse();
    return null;
  }
}

interface Image {
  file_path: string;
  iso_639_1: string | null;
}

interface Title {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path: string | null;
  backdrop_path: string | null;
}

interface TitleDetails extends Title {
  tagline: string;
  runtime?: number;
  episode_run_time?: number[];
  genres: { name: string }[];
  created_by?: { name: string }[];
  credits: { cast: { name: string }[]; crew: { name: string; job: string }[] };
  images: { posters: Image[]; backdrops: Image[]; logos: Image[] };
  external_ids: { imdb_id: string | null };
}

const poster = (path: string | null) => (path ? `${IMAGES}/w780${path}` : null);
const backdrop = (path: string | null) => (path ? `${IMAGES}/w1280${path}` : null);
const yearOf = (item: Title) => Number((item.release_date ?? item.first_air_date)?.slice(0, 4)) || null;

async function getFilm(key: string, id: number, type: MediaType, signal?: AbortSignal): Promise<FilmDetails> {
  const item = await ask<TitleDetails>(key, `/${type}/${id}`, { append_to_response: "credits,images,external_ids" }, signal);
  // Stills without a language tag carry no lettering, so they come first.
  const stills = [...item.images.backdrops].sort((a, b) => Number(a.iso_639_1 !== null) - Number(b.iso_639_1 !== null));
  return {
    tmdbId: item.id,
    tmdbType: type,
    slug: null,
    title: item.title ?? item.name ?? "",
    year: yearOf(item),
    poster: poster(item.poster_path),
    backdrop: backdrop(item.backdrop_path),
    tagline: item.tagline || null,
    runtime: item.runtime ?? item.episode_run_time?.[0] ?? null,
    directors: item.created_by?.map((person) => person.name)
      ?? item.credits.crew.filter((person) => person.job === "Director").map((person) => person.name),
    genres: item.genres.map((genre) => genre.name),
    cast: item.credits.cast.slice(0, 6).map((person) => person.name),
    posters: item.images.posters.slice(0, 36).map((image) => `${IMAGES}/w780${image.file_path}`),
    backdrops: stills.slice(0, 36).map((image) => `${IMAGES}/w1280${image.file_path}`),
    // English lettering first. SVG files are skipped, since the image route takes only pictures.
    logos: item.images.logos
      .filter((image) => image.file_path.endsWith(".png"))
      .sort((a, b) => Number(b.iso_639_1 === "en") - Number(a.iso_639_1 === "en"))
      .slice(0, 8)
      .map((image) => `${IMAGES}/w500${image.file_path}`),
    imdbId: item.external_ids.imdb_id,
  };
}

/** A film with all its artwork, or null when there is no key or TMDB cannot help, so that it is looked up without. */
export async function filmFromTmdb({ title, year, slug, tmdbId, tmdbType }: DiaryEntry, signal?: AbortSignal): Promise<FilmDetails | null> {
  try {
    return await withKey(async (key) => {
      const found = tmdbId ?? (await search(key, title, year, signal))[0]?.id;
      return found ? { ...(await getFilm(key, found, tmdbType ?? "movie", signal)), slug } : null;
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    return null;
  }
}

export type SearchHit = FilmRef & { poster: string | null };

async function search(key: string, query: string, year: number | null, signal?: AbortSignal): Promise<Title[]> {
  const params = { query, include_adult: "false", ...(year && { year: String(year) }) };
  return (await ask<{ results: Title[] }>(key, "/search/movie", params, signal)).results;
}

/** Films by any part of their name, or null without a key. */
export const searchTmdb = (query: string, signal?: AbortSignal): Promise<SearchHit[] | null> =>
  withKey(async (key) =>
    (await search(key, query, null, signal)).slice(0, 12).map((item) => ({
      title: item.title ?? "",
      year: yearOf(item),
      slug: null,
      tmdbId: item.id,
      tmdbType: "movie",
      poster: item.poster_path ? `${IMAGES}/w342${item.poster_path}` : null,
    })),
  );
