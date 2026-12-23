import "server-only";
import { XMLParser } from "fast-xml-parser";
import { cacheLife } from "next/cache";
import type { DiaryEntry, FilmDetails } from "@/lib/film/types";
import { fetchUpstream, UpstreamError } from "./http";
import { parseFeed, parseFilmPage } from "./letterboxd-parse";

export type FeedResult =
  | { ok: true; entries: DiaryEntry[] }
  | { ok: false; status: number };

const xml = new XMLParser({ ignoreAttributes: false, parseTagValue: false, isArray: (name) => name === "item" });

/** Failures are returned, not thrown, so an unknown username is cached briefly too. */
export async function getDiary(username: string): Promise<FeedResult> {
  "use cache";
  cacheLife("minutes");
  try {
    const res = await fetchUpstream(`https://letterboxd.com/${username}/rss/`);
    return { ok: true, entries: parseFeed(xml.parse(await res.text())) };
  } catch (error) {
    return { ok: false, status: error instanceof UpstreamError ? error.status : 502 };
  }
}

export async function getFilmPage(slug: string): Promise<FilmDetails | null> {
  "use cache";
  cacheLife("weeks");
  try {
    const res = await fetchUpstream(`https://letterboxd.com/film/${slug}/`);
    return parseFilmPage(slug, await res.text());
  } catch {
    cacheLife("minutes");
    return null;
  }
}

/** Export files carry boxd.it links; the redirect target holds the film slug. */
export async function resolveShortLink(uri: string): Promise<string | null> {
  "use cache";
  cacheLife("max");
  const code = /^https:\/\/boxd\.it\/([A-Za-z0-9]+)$/.exec(uri)?.[1];
  if (!code) return null;
  const res = await fetch(`https://boxd.it/${code}`, { redirect: "manual" });
  return /\/film\/([a-z0-9-]+)/.exec(res.headers.get("location") ?? "")?.[1] ?? null;
}
