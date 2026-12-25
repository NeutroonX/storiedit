import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { fetchFilmPage } from "@/lib/api";
import { readTints } from "@/lib/card/art";
import { bestPoster } from "@/lib/film/entry";
import { distinct } from "@/lib/film/shelves";
import { filmKey, type DiaryEntry, type FilmDetails, type Library } from "@/lib/film/types";
import { wrappedOf, type Wrapped } from "@/lib/film/wrapped";

/** Films looked up side by side. More than this and Letterboxd could take the site for an attack. */
const AT_ONCE = 4;

const factsQuery = (entry: DiaryEntry) => queryOptions({ queryKey: ["film-page", filmKey(entry)], queryFn: ({ signal }) => fetchFilmPage(entry, signal) });
const tintQuery = (src: string) => queryOptions({ queryKey: ["tints", src], queryFn: () => readTints(src) });

export interface YearRead {
  /** Films of the year, the newest first. */
  films: DiaryEntry[];
  done: number;
  /** Null until every film has been looked up, and for a year without films. */
  w: Wrapped | null;
  /** The strongest colour of each poster, by its address. */
  tints: ReadonlyMap<string, string>;
}

const NOTHING = { details: new Map<string, FilmDetails>(), tints: new Map<string, string>() };

/** Looks up every film of a year and its colour, a few at a time. One that cannot be found still counts as watched. */
export function useWrapped(library: Library, year: number): YearRead {
  const client = useQueryClient();
  const films = useMemo(() => distinct(library.entries.filter((entry) => entry.watchedOn?.startsWith(`${year}-`))), [library, year]);
  const [read, setRead] = useState<{ of: DiaryEntry[] | null; done: number } & typeof NOTHING>({ of: null, done: 0, ...NOTHING });

  useEffect(() => {
    let current = true;
    const queue = [...films];
    const found = { details: new Map<string, FilmDetails>(), tints: new Map<string, string>() };
    let done = 0;
    const work = async () => {
      for (let entry = queue.shift(); entry && current; entry = queue.shift()) {
        const details = await client.fetchQuery(factsQuery(entry)).catch(() => undefined);
        if (details) found.details.set(filmKey(entry), details);
        const poster = bestPoster(entry, details);
        const tints = poster && (await client.fetchQuery(tintQuery(poster)).catch(() => null));
        if (poster && tints) found.tints.set(poster, tints[0]);
        done++;
        if (current) setRead({ of: films, done, ...(done === films.length ? found : NOTHING) });
      }
    };
    void Promise.all(Array.from({ length: AT_ONCE }, work));
    return () => {
      current = false;
    };
  }, [client, films]);

  const done = read.of === films ? read.done : 0;
  const w = useMemo(() => (done > 0 && done === films.length ? wrappedOf(library.entries, year, read.details) : null), [done, films, library, year, read.details]);
  return { films, done, w, tints: read.tints };
}
