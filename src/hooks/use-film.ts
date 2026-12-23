import { queryOptions, useQuery } from "@tanstack/react-query";
import { fetchFilm } from "@/lib/api";
import { filmKey, type DiaryEntry } from "@/lib/film/types";

export const filmQuery = (entry: DiaryEntry) =>
  queryOptions({ queryKey: ["film", filmKey(entry)], queryFn: ({ signal }) => fetchFilm(entry, signal) });

export function useFilm(entry: DiaryEntry | null, enabled = true) {
  return useQuery({ ...filmQuery(entry ?? PLACEHOLDER), enabled: enabled && entry !== null });
}

const PLACEHOLDER: DiaryEntry = {
  id: "", title: "", year: null, slug: null, tmdbId: null, tmdbType: null, watchedOn: null,
  rating: null, rewatch: false, liked: false, review: null, poster: null, uri: null,
};
