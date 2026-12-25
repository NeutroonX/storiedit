import type { FeedbackKind } from "@/lib/feedback";
import type { OwnerReport } from "@/lib/owner";
import type { DiaryEntry, FilmDetails, Library } from "@/lib/film/types";
import { visitId } from "@/lib/telemetry/track";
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
const DETAILS_VERSION = "3";

export const fetchFilm = async (entry: DiaryEntry, signal?: AbortSignal): Promise<FilmDetails> => (await filmFromTmdb(entry, signal)) ?? fetchFilmPage(entry, signal);

/** What the film's own page says. Only this one has everything Wrapped counts, whether or not the reader has a TMDB key. */
export async function fetchFilmPage(entry: DiaryEntry, signal?: AbortSignal): Promise<FilmDetails> {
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

const send = <T>(method: "POST" | "DELETE", path: string, body: unknown) => get<T>(path, undefined, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** "listed" while the owner has yet to decide, or the site cannot send email: the code comes later. */
export const askInvite = (email: string) => send<{ status: "sent" | "listed" }>("POST", "/api/invite/join", { email, visit: visitId() });
export const enterCode = (code: string) => send<{ status: "in" }>("POST", "/api/invite/redeem", { code });

export const sendFeedback = (message: { kind: FeedbackKind; text: string; page: string }) => send<{ status: "sent" }>("POST", "/api/feedback", message);

export const openOwnerPage = (code: string) => send<{ status: "in" }>("POST", "/api/owner/session", { code });
export const closeOwnerPage = (everywhere: boolean) => send<{ status: "out" }>("DELETE", "/api/owner/session", { everywhere });

export type InviteDecision = { action: "approve" | "decline"; id: string } | { action: "auto"; on: boolean };
export const decideInvite = (decision: InviteDecision) => send<{ status: "done" }>("POST", "/api/owner/invites", decision);

export type FeedbackDecision = { action: "done" | "open" | "delete"; id: string };
export const settleFeedback = (decision: FeedbackDecision) => send<{ status: "done" }>("POST", "/api/owner/feedback", decision);

export const fetchOwnerReport = (signal?: AbortSignal) => get<OwnerReport>("/api/owner", signal);
