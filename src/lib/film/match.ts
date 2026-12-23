import { filmKey, type DiaryEntry } from "./types";

export interface SharedFilm {
  film: DiaryEntry;
  a: number | null;
  b: number | null;
}

export interface MatchResult {
  shared: SharedFilm[];
  /** Null until both people have rated at least three of the same films. */
  score: number | null;
  ratedTogether: number;
  agree: SharedFilm[];
  clash: SharedFilm[];
}

const MIN_RATED = 3;
const WORST_GAP = 4.5;

function latestByFilm(entries: DiaryEntry[]): Map<string, DiaryEntry> {
  const films = new Map<string, DiaryEntry>();
  for (const entry of entries) {
    const key = matchKey(entry);
    const known = films.get(key);
    if (!known || (known.rating === null && entry.rating !== null)) films.set(key, entry);
  }
  return films;
}

/** Exports carry no TMDB id, so title and year are what both sources share. */
function matchKey(entry: DiaryEntry): string {
  return entry.year ? `${entry.title.toLowerCase()}:${entry.year}` : filmKey(entry);
}

export function compareTaste(a: DiaryEntry[], b: DiaryEntry[]): MatchResult {
  const theirs = latestByFilm(b);
  const shared: SharedFilm[] = [];
  for (const [key, film] of latestByFilm(a)) {
    const other = theirs.get(key);
    if (other) shared.push({ film, a: film.rating, b: other.rating });
  }

  const rated = shared.filter((pair) => pair.a !== null && pair.b !== null);
  const gap = (pair: SharedFilm) => Math.abs(pair.a! - pair.b!);
  const mean = rated.reduce((sum, pair) => sum + gap(pair), 0) / rated.length;
  const ranked = [...rated].sort((x, y) => gap(x) - gap(y) || y.a! + y.b! - (x.a! + x.b!));

  return {
    shared,
    ratedTogether: rated.length,
    score: rated.length >= MIN_RATED ? Math.round((1 - mean / WORST_GAP) * 100) : null,
    agree: ranked.filter((pair) => gap(pair) <= 0.5).slice(0, 4),
    clash: ranked.filter((pair) => gap(pair) >= 1.5).reverse().slice(0, 4),
  };
}
