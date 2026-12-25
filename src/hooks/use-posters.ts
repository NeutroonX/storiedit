import { useQueries } from "@tanstack/react-query";
import { bestPoster } from "@/lib/film/entry";
import type { DiaryEntry } from "@/lib/film/types";
import { filmQuery } from "./use-film";

/** Posters of these films, looked up where the diary does not carry them. Those not found are left out. */
export const usePosters = (entries: DiaryEntry[]): string[] =>
  useQueries({ queries: entries.map((entry) => ({ ...filmQuery(entry), enabled: entry.poster === null })) })
    .flatMap(({ data }, i) => bestPoster(entries[i], data) ?? []);
