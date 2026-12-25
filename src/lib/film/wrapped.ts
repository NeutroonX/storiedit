import type { Tally } from "./stats";
import { filmKey, type CrewRole, type DiaryEntry, type FilmDetails } from "./types";

/** Wrapped is on from 25 December to 30 January by the reader's own calendar, and looks back on the year that is ending. */
export function wrappedYear(now: Date): number | null {
  const [month, day] = [now.getMonth(), now.getDate()];
  if (month === 11 && day >= 25) return now.getFullYear();
  if (month === 0 && day <= 30) return now.getFullYear() - 1;
  return null;
}

/** One watch, with what is known about its film. */
export interface Seen {
  entry: DiaryEntry;
  details: FilmDetails | null;
}

export const posterOf = ({ entry, details }: Seen): string | null => details?.poster ?? entry.poster;
/** A picture to stand behind words. */
export const stillOf = (seen: Seen): string | null => seen.details?.backdrop ?? posterOf(seen);

/** A name with the films behind it, best rated first. */
export interface Group extends Tally {
  films: Seen[];
}

/** A film the reader and everyone else see differently. */
export interface Gap {
  film: Seen;
  mine: number;
  theirs: number;
}

export type KindId = "traveller" | "globetrotter" | "premiere" | "loyal" | "marathon" | "critic" | "heart" | "hunter";

export interface Kind {
  id: KindId;
  /** Films that earned it, the most telling first. */
  films: Seen[];
  /** The number its reason is built on. */
  n: number;
}

export interface Wrapped {
  year: number;
  /** Every watch, first to last. */
  seen: Seen[];
  /** Every film once, by its best rating. */
  films: Seen[];
  rewatches: number;
  /** Watches in the year before, or null when the diary does not reach back that far. */
  before: number | null;
  /** Watches by ISO date. */
  days: ReadonlyMap<string, Seen[]>;
  /** Watches in each month, and the month with the most, 0 to 11. */
  months: number[];
  month: { index: number; count: number };
  weekday: Tally;
  /** Days in a row with a film, and the most days in a row without one. */
  streak: number;
  pause: number;
  /** The most films in one day. */
  fullest: { date: string; count: number };
  average: number | null;
  /** Films for ½ to 5 stars, in half-star steps. */
  ratings: Seen[][];
  liked: number;
  reviews: number;
  words: number;
  /** Lines worth quoting, from the best rated film down. */
  lines: { text: string; film: Seen }[];
  oldest: Seen | null;
  newest: Seen | null;
  decades: Tally[];
  /** Everything below needs film details, and covers only the films they were found for. */
  minutes: number;
  timed: number;
  genres: Group[];
  countries: Group[];
  languages: Group[];
  directors: Group[];
  actors: Group[];
  crew: Record<CrewRole, Group[]>;
  studios: Group[];
  /** Stars above or below everyone else, on average. */
  lean: number | null;
  compared: number;
  harsher: number;
  above: Gap | null;
  below: Gap | null;
  gem: Seen | null;
  longest: Seen | null;
  shortest: Seen | null;
  lowest: Seen | null;
  crowd: Seen | null;
  /** The film watched most often, when that was more than once. */
  again: { film: Seen; times: number } | null;
  kind: Kind | null;
  /** The best rated films. */
  top: Seen[];
}

const DAY = 86_400_000;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const ratingOf = ({ entry }: Seen) => entry.rating ?? 0;

const best = (a: Seen, b: Seen) =>
  ratingOf(b) - ratingOf(a) || Number(b.entry.liked) - Number(a.entry.liked) || (b.entry.watchedOn ?? "").localeCompare(a.entry.watchedOn ?? "");

/** Counts films under each of their names. Of equal counts, the better rated comes first. */
function groups(films: Seen[], namesOf: (seen: Seen) => readonly string[]): Group[] {
  const found = new Map<string, Seen[]>();
  for (const film of films) for (const name of new Set(namesOf(film))) found.set(name, [...(found.get(name) ?? []), film]);
  const mean = (all: Seen[]) => all.reduce((sum, film) => sum + ratingOf(film), 0) / all.length;
  return [...found]
    .map(([name, all]) => ({ name, count: all.length, films: all.sort(best) }))
    .sort((a, b) => b.count - a.count || mean(b.films) - mean(a.films) || a.name.localeCompare(b.name));
}

/** The film for which `measure` is highest. Films without a measure do not take part. */
function most(films: Seen[], measure: (seen: Seen) => number | null | undefined): Seen | null {
  let found: { film: Seen; value: number } | null = null;
  for (const film of films) {
    const value = measure(film);
    if (value !== null && value !== undefined && (!found || value > found.value)) found = { film, value };
  }
  return found?.film ?? null;
}
const negative = (value: number | null | undefined) => (value === null || value === undefined ? null : -value);

const SHORTEST_LINE = 24;
const LONGEST_LINE = 130;

/** The first sentence that says something and can be set large. A short review counts as one, however it ends. */
function quotable(review: string): string | null {
  const whole = review.replace(/\s+/g, " ").trim();
  if (whole.length <= LONGEST_LINE) return whole.length >= SHORTEST_LINE ? whole : null;
  for (const { segment } of new Intl.Segmenter("en", { granularity: "sentence" }).segment(review.replace(/\s+/g, " "))) {
    const text = segment.trim();
    if (text.length >= SHORTEST_LINE && text.length <= LONGEST_LINE && /[.!?…]["”’')]*$/.test(text)) return text;
  }
  return null;
}

/** Runs of days with a film, and the gaps between them. */
function runs(dates: string[]): { streak: number; pause: number } {
  let [streak, pause, run] = [0, 0, 0];
  dates.forEach((date, i) => {
    const gap = i ? (utc(date) - utc(dates[i - 1])) / DAY : 0;
    run = gap === 1 ? run + 1 : 1;
    streak = Math.max(streak, run);
    pause = Math.max(pause, gap - 1);
  });
  return { streak, pause };
}

/** Films from this long ago count as old ones. */
const OLD = 25;
/** Fewer ratings than this, and a film is little known. */
const LITTLE_KNOWN = 15_000;
const HOME = "English";

/** What the year says about its viewer. Each kind is measured against what would be a clear case of it, and the clearest one wins. */
function kindOf(w: Omit<Wrapped, "kind">): Kind | null {
  const { films, year } = w;
  if (films.length < 5) return null;
  const share = (some: Seen[], clear: number) => some.length / films.length / clear;
  const old = films.filter(({ entry }) => entry.year && entry.year <= year - OLD).sort((a, b) => a.entry.year! - b.entry.year!);
  const fresh = films.filter(({ entry }) => entry.year === year);
  const again = w.seen.filter(({ entry }) => entry.rewatch);
  const hidden = films.filter(({ details }) => (details?.facts?.ratings ?? Infinity) < LITTLE_KNOWN);
  const abroad = w.languages.filter(({ name }) => name !== HOME).flatMap((group) => group.films);
  const gap = ({ entry, details }: Seen) => entry.rating! - details!.facts!.average!;
  const judged = films.filter(({ entry, details }) => entry.rating !== null && details?.facts?.average).sort((a, b) => gap(a) - gap(b));
  const lean = w.compared >= 5 ? (w.lean ?? 0) : 0;
  const candidates: (Kind & { score: number })[] = [
    { id: "traveller", films: old, n: old.length, score: share(old, 0.4) },
    { id: "globetrotter", films: abroad, n: w.languages.length, score: w.languages.length < 4 ? 0 : Math.min(1.2, w.languages.length / 10) * Math.min(1, share(abroad, 0.4)) },
    { id: "premiere", films: fresh.sort(best), n: fresh.length, score: share(fresh, 0.8) },
    { id: "loyal", films: again.sort(best), n: again.length, score: again.length / w.seen.length / 0.25 },
    { id: "marathon", films: w.seen, n: Math.max(w.streak, w.fullest.count), score: Math.max(w.streak / 10, w.fullest.count / 5) },
    { id: "critic", films: judged, n: w.harsher, score: -lean / 0.5 },
    { id: "heart", films: [...judged].reverse(), n: w.compared - w.harsher, score: lean / 0.4 },
    { id: "hunter", films: hidden.sort(best), n: hidden.length, score: share(hidden, 0.5) },
  ];
  const { id, films: earned, n } = candidates.reduce((a, b) => (b.score > a.score ? b : a));
  return { id, films: earned, n };
}

/** Null for a year without a dated film. */
export function wrappedOf(entries: DiaryEntry[], year: number, details: ReadonlyMap<string, FilmDetails>): Wrapped | null {
  const inYear = (entry: DiaryEntry, of: number) => entry.watchedOn?.startsWith(`${of}-`);
  const seen = entries
    .filter((entry) => inYear(entry, year))
    .map((entry): Seen => ({ entry, details: details.get(filmKey(entry)) ?? null }))
    .sort((a, b) => a.entry.watchedOn!.localeCompare(b.entry.watchedOn!));
  if (!seen.length) return null;

  const byFilm = new Map<string, Seen[]>();
  const days = new Map<string, Seen[]>();
  for (const one of seen) {
    const [key, date] = [filmKey(one.entry), one.entry.watchedOn!];
    byFilm.set(key, [...(byFilm.get(key) ?? []), one]);
    days.set(date, [...(days.get(date) ?? []), one]);
  }
  const films = [...byFilm.values()].map((all) => all.reduce((a, b) => (ratingOf(b) > ratingOf(a) ? b : a)));
  const ranked = [...films].sort(best);

  const months = Array.from({ length: 12 }, (_, i) => seen.filter(({ entry }) => Number(entry.watchedOn!.slice(5, 7)) === i + 1).length);
  const weekday = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" });
  const tally = (names: string[]): Tally[] => groups(names.map((name) => ({ entry: { rating: null, title: name } as DiaryEntry, details: null })), ({ entry }) => [entry.title]).map(({ name, count }) => ({ name, count }));
  const fullest = [...days].reduce((a, b) => (b[1].length > a[1].length ? b : a));

  const rated = films.filter(({ entry }) => entry.rating !== null);
  const reviewed = ranked.filter(({ entry }) => entry.review);
  const dated = films.filter(({ entry }) => entry.year);
  const facts = (film: Seen) => film.details?.facts;
  const crew = (role: CrewRole) => groups(films, (film) => facts(film)?.crew[role] ?? []);
  const gaps = rated.flatMap((film): Gap[] => {
    const theirs = facts(film)?.average;
    return theirs ? [{ film, mine: film.entry.rating!, theirs }] : [];
  });
  const byGap = [...gaps].sort((a, b) => b.mine - b.theirs - (a.mine - a.theirs));
  const [above, below] = [byGap[0], byGap.at(-1)];
  const runtime = ({ details }: Seen) => details?.runtime;
  const timed = seen.filter(runtime);
  const mostSeen = [...byFilm.values()].reduce((a, b) => (b.length > a.length ? b : a));
  const loved = rated.filter(({ entry }) => entry.rating! >= 3.5);

  const w: Omit<Wrapped, "kind"> = {
    year,
    seen,
    films,
    rewatches: seen.filter(({ entry }) => entry.rewatch).length,
    before: entries.some((entry) => entry.watchedOn && entry.watchedOn < `${year}-01-01`) ? entries.filter((entry) => inYear(entry, year - 1)).length : null,
    days,
    months,
    month: { index: months.indexOf(Math.max(...months)), count: Math.max(...months) },
    weekday: tally(seen.map(({ entry }) => weekday.format(utc(entry.watchedOn!))))[0],
    ...runs([...days.keys()]),
    fullest: { date: fullest[0], count: fullest[1].length },
    average: rated.length ? rated.reduce((sum, film) => sum + film.entry.rating!, 0) / rated.length : null,
    ratings: Array.from({ length: 10 }, (_, i) => ranked.filter(({ entry }) => entry.rating === (i + 1) / 2)),
    liked: films.filter(({ entry }) => entry.liked).length,
    reviews: reviewed.length,
    words: reviewed.reduce((sum, { entry }) => sum + entry.review!.split(/\s+/).filter(Boolean).length, 0),
    lines: reviewed.flatMap((film) => {
      const text = quotable(film.entry.review!);
      return text ? [{ text, film }] : [];
    }),
    oldest: most(dated, ({ entry }) => negative(entry.year)),
    newest: most([...ranked].filter(({ entry }) => entry.year), ({ entry }) => entry.year),
    decades: tally(dated.map(({ entry }) => `${Math.floor(entry.year! / 10) * 10}s`)),
    minutes: timed.reduce((sum, film) => sum + runtime(film)!, 0),
    timed: timed.length,
    genres: groups(films, ({ details: d }) => d?.genres ?? []),
    countries: groups(films, (film) => facts(film)?.countries ?? []),
    languages: groups(films, (film) => (facts(film)?.language ? [facts(film)!.language!] : [])),
    directors: groups(films, ({ details: d }) => d?.directors ?? []),
    actors: groups(films, (film) => facts(film)?.actors ?? film.details?.cast ?? []),
    crew: { writer: crew("writer"), cinematography: crew("cinematography"), editor: crew("editor"), composer: crew("composer") },
    studios: groups(films, (film) => facts(film)?.studios ?? []),
    lean: gaps.length ? gaps.reduce((sum, gap) => sum + gap.mine - gap.theirs, 0) / gaps.length : null,
    compared: gaps.length,
    harsher: gaps.filter((gap) => gap.mine < gap.theirs).length,
    above: above && above.mine > above.theirs ? above : null,
    below: below && below.mine < below.theirs ? below : null,
    gem: most(loved, (film) => negative(facts(film)?.ratings)),
    longest: most(films, runtime),
    shortest: most(films, (film) => negative(runtime(film))),
    lowest: most(rated, ({ entry }) => negative(entry.rating)),
    crowd: most(films, (film) => facts(film)?.ratings),
    again: mostSeen.length > 1 ? { film: mostSeen.reduce((a, b) => (ratingOf(b) > ratingOf(a) ? b : a)), times: mostSeen.length } : null,
    top: ranked.filter(({ entry }) => entry.rating !== null).slice(0, 5),
  };
  return { ...w, kind: kindOf(w) };
}
