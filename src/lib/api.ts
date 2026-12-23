import type { OwnerReport } from "@/lib/owner";
import type { DiaryEntry, FilmDetails, Library } from "@/lib/film/types";
import { filmFromTmdb, searchTmdb, type SearchHit } from "@/lib/tmdb";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function get<T>(path: string, signal?: AbortSignal, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError("You appear to be offline.", 0);
  }
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(body.error ?? "Something went wrong. Try again.", res.status);
  return body;
}

export const fetchDiary = (username: string, signal?: AbortSignal) =>
  get<Library>(`/api/diary/${encodeURIComponent(username)}`, signal);

/** Browsers keep film details for a day. Raise this when `FilmDetails` changes, so that older copies are not reused. */
const DETAILS_VERSION = "2";

export async function fetchFilm(entry: DiaryEntry, signal?: AbortSignal): Promise<FilmDetails> {
  const full = await filmFromTmdb(entry, signal);
  if (full) return full;
  const query = new URLSearchParams({ v: DETAILS_VERSION });
  for (const key of ["title", "year", "slug", "tmdbId", "tmdbType", "uri"] as const) {
    if (entry[key] !== null) query.set(key, String(entry[key]));
  }
  const film = await get<Omit<FilmDetails, "logos" | "imdbId"> & Partial<FilmDetails>>(`/api/film?${query}`, signal);
  return { ...film, logos: film.logos ?? [], imdbId: film.imdbId ?? null };
}

export interface SearchResponse {
  /** True without a TMDB key, when only full titles can be matched. */
  exactOnly: boolean;
  results: SearchHit[];
}

export async function searchFilms(query: string, signal?: AbortSignal): Promise<SearchResponse> {
  const hits = await searchTmdb(query, signal);
  if (hits) return { exactOnly: false, results: hits };
  const { results } = await get<Pick<SearchResponse, "results">>(`/api/search?q=${encodeURIComponent(query)}`, signal);
  return { exactOnly: true, results };
}

const post = <T>(path: string, body: unknown) => get<T>(path, undefined, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** "listed" while the site cannot send email yet: the address is kept, and the code comes later. */
export const askInvite = (email: string) => post<{ status: "sent" | "listed" }>("/api/invite/join", { email });
export const enterCode = (code: string) => post<{ status: "in" }>("/api/invite/redeem", { code });

export const fetchOwnerReport = (signal?: AbortSignal) => get<OwnerReport>("/api/owner", signal);
