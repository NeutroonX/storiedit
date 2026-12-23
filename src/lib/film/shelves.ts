import type { Message } from "@/lib/i18n";
import { filmKey, type DiaryEntry } from "./types";

/** Ways of cutting a diary, used as rows on the home page and as filters in the diary. */
export const SHELVES = {
  all: { name: "All", test: () => true },
  loved: { name: "Loved", test: (entry) => entry.liked },
  best: { name: "Four stars and up", test: (entry) => (entry.rating ?? 0) >= 4 },
  reviews: { name: "Reviews", test: (entry) => entry.review !== null },
  rewatches: { name: "Rewatches", test: (entry) => entry.rewatch },
} as const satisfies Record<string, { name: Message; test: (entry: DiaryEntry) => boolean }>;
export type ShelfId = keyof typeof SHELVES;
export const SHELF_IDS = Object.keys(SHELVES) as ShelfId[];

export const ORDERS = {
  watched: { name: "Newest first", compare: (a, b) => (b.watchedOn ?? "").localeCompare(a.watchedOn ?? "") },
  rating: { name: "Highest rated", compare: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) },
  title: { name: "A to Z", compare: (a, b) => a.title.localeCompare(b.title) },
  year: { name: "Release year", compare: (a, b) => (b.year ?? 0) - (a.year ?? 0) },
} as const satisfies Record<string, { name: Message; compare: (a: DiaryEntry, b: DiaryEntry) => number }>;
export type OrderId = keyof typeof ORDERS;

/** Each film once, where it was logged last. */
export function distinct(entries: DiaryEntry[]): DiaryEntry[] {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    const key = filmKey(entry);
    return !seen.has(key) && seen.add(key);
  });
}
