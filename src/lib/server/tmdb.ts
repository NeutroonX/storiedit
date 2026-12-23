import "server-only";
import { cacheLife } from "next/cache";
import type { FilmDetails, FilmRef, MediaType } from "@/lib/film/types";
import { fetchUpstream } from "./http";

const API = "https://api.themoviedb.org/3";
const IMAGES = "https://image.tmdb.org/t/p";

export const hasTmdb = () => Boolean(process.env.TMDB_ACCESS_TOKEN);

async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const query = new URLSearchParams(params);
  const res = await fetchUpstream(`${API}${path}?${query}`, {
    headers: { authorization: `Bearer ${process.env.TMDB_ACCESS_TOKEN}`, accept: "application/json" },
  });
  return (await res.json()) as T;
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

export async function getTmdbFilm(id: number, type: MediaType): Promise<FilmDetails | null> {
  "use cache";
  cacheLife("weeks");
  try {
    const item = await tmdb<TitleDetails>(`/${type}/${id}`, {
      append_to_response: "credits,images,external_ids",
    });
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
  } catch {
    cacheLife("minutes");
    return null;
  }
}

export type SearchHit = FilmRef & { poster: string | null };

export async function searchTmdb(query: string): Promise<SearchHit[]> {
  "use cache";
  cacheLife("days");
  const { results } = await tmdb<{ results: Title[] }>("/search/movie", { query, include_adult: "false" });
  return results.slice(0, 12).map((item) => ({
    title: item.title ?? "",
    year: yearOf(item),
    slug: null,
    tmdbId: item.id,
    tmdbType: "movie",
    poster: item.poster_path ? `${IMAGES}/w342${item.poster_path}` : null,
  }));
}

export async function matchTmdb(title: string, year: number | null): Promise<number | null> {
  "use cache";
  cacheLife("weeks");
  const params: Record<string, string> = { query: title };
  if (year) params.year = String(year);
  const { results } = await tmdb<{ results: Title[] }>("/search/movie", params);
  return results[0]?.id ?? null;
}
