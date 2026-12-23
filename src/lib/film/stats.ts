import type { Locale } from "@/lib/i18n";
import { filmKey, type DiaryEntry, type FilmDetails } from "./types";

export interface Tally {
  name: string;
  count: number;
}

export interface RecapStats {
  label: string;
  watches: number;
  films: number;
  rewatches: number;
  average: number | null;
  /** Counts for ½ to 5 stars, in half-star steps. */
  ratings: number[];
  /** One count per month of the period. */
  months: { label: string; count: number }[];
  busiestDay: Tally | null;
  longestStreak: number;
  decades: Tally[];
  top: DiaryEntry[];
  /** Everything below comes from film details and covers only `detailed` watches. */
  detailed: number;
  minutes: number;
  directors: Tally[];
  genres: Tally[];
}

const DAY = 86_400_000;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

function tally(names: Iterable<string>): Tally[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Longest run of consecutive days with at least one film. */
export function longestStreak(dates: string[]): number {
  const days = [...new Set(dates)].map(utc).sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  days.forEach((day, i) => {
    run = i > 0 && day - days[i - 1] === DAY ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

function monthSpan(from: string, to: string, locale: Locale) {
  const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  const cursor = new Date(utc(`${from.slice(0, 7)}-01`));
  const end = to.slice(0, 7);
  const span: { key: string; label: string }[] = [];
  while (cursor.toISOString().slice(0, 7) <= end) {
    span.push({ key: cursor.toISOString().slice(0, 7), label: month.format(cursor) });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return span;
}

export interface Period {
  label: string;
  from: string;
  to: string;
}

export function periodsOf(entries: DiaryEntry[], today: string): Period[] {
  const dated = entries.flatMap((entry) => (entry.watchedOn ? [entry.watchedOn] : []));
  const years = [...new Set(dated.map((date) => date.slice(0, 4)))].sort().reverse();
  const back = (days: number) => new Date(utc(today) - days * DAY).toISOString().slice(0, 10);
  return [
    ...years.map((year) => ({ label: year, from: `${year}-01-01`, to: `${year}-12-31` })),
    { label: "Last 30 days", from: back(29), to: today },
    { label: "Last 7 days", from: back(6), to: today },
  ];
}

export function recapOf(entries: DiaryEntry[], period: Period, details: ReadonlyMap<string, FilmDetails>, locale: Locale): RecapStats {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" });
  const watched = entries.filter((entry) => entry.watchedOn && entry.watchedOn >= period.from && entry.watchedOn <= period.to);
  const rated = watched.flatMap((entry) => (entry.rating === null ? [] : [entry.rating]));
  const ratings = Array.from({ length: 10 }, (_, i) => rated.filter((rating) => rating === (i + 1) / 2).length);

  const best = new Map<string, DiaryEntry>();
  for (const entry of watched) {
    const key = filmKey(entry);
    const known = best.get(key);
    if (!known || (entry.rating ?? 0) > (known.rating ?? 0)) best.set(key, entry);
  }
  const films = [...best.values()];

  const known = watched.flatMap((entry) => details.get(filmKey(entry)) ?? []);
  const counts = new Map<string, number>();
  for (const entry of watched) {
    const key = entry.watchedOn!.slice(0, 7);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return {
    label: period.label,
    watches: watched.length,
    films: films.length,
    rewatches: watched.filter((entry) => entry.rewatch).length,
    average: rated.length ? rated.reduce((sum, rating) => sum + rating, 0) / rated.length : null,
    ratings,
    months: monthSpan(period.from, period.to, locale).map(({ key, label }) => ({ label, count: counts.get(key) ?? 0 })),
    busiestDay: tally(watched.map((entry) => weekday.format(utc(entry.watchedOn!))))[0] ?? null,
    longestStreak: longestStreak(watched.map((entry) => entry.watchedOn!)),
    decades: tally(watched.flatMap((entry) => (entry.year ? [`${Math.floor(entry.year / 10) * 10}s`] : []))),
    top: films
      .filter((entry) => entry.rating !== null)
      .sort((a, b) => b.rating! - a.rating! || Number(b.liked) - Number(a.liked) || b.watchedOn!.localeCompare(a.watchedOn!))
      .slice(0, 5),
    detailed: known.length,
    minutes: known.reduce((sum, film) => sum + (film.runtime ?? 0), 0),
    directors: tally(known.flatMap((film) => film.directors)).slice(0, 5),
    genres: tally(known.flatMap((film) => film.genres)).slice(0, 5),
  };
}
