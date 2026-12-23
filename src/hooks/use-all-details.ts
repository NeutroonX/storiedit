import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { filmKey, type DiaryEntry, type FilmDetails } from "@/lib/film/types";
import { filmQuery } from "./use-film";

const AT_ONCE = 4;

/** Looks up a long list of films a few at a time, reporting as it goes. */
export function useAllDetails() {
  const client = useQueryClient();
  const run = useRef<AbortController | null>(null);
  const [details, setDetails] = useState<ReadonlyMap<string, FilmDetails>>(new Map());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  useEffect(() => () => run.current?.abort(), []);

  const load = useCallback(
    async (entries: DiaryEntry[]) => {
      run.current?.abort();
      const { signal } = (run.current = new AbortController());
      const queue = [...new Map(entries.map((entry) => [filmKey(entry), entry]))];
      const total = queue.length;
      const found = new Map<string, FilmDetails>();
      let done = 0;
      setProgress({ done, total });

      const work = async () => {
        for (let next = queue.shift(); next && !signal.aborted; next = queue.shift()) {
          const [key, entry] = next;
          const film = await client.fetchQuery(filmQuery(entry)).catch(() => null);
          if (film) found.set(key, film);
          done++;
          if (!signal.aborted) setProgress({ done, total });
        }
      };
      await Promise.all(Array.from({ length: AT_ONCE }, work));
      if (signal.aborted) return;
      setDetails((known) => new Map([...known, ...found]));
      setProgress(null);
    },
    [client],
  );

  const stop = useCallback(() => {
    run.current?.abort();
    setProgress(null);
  }, []);

  return { details, progress, load, stop };
}
