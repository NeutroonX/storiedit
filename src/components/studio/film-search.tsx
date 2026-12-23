"use client";

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useState } from "react";
import { PosterImage } from "@/components/app/poster-image";
import { TmdbKeyPrompt } from "@/components/app/tmdb-key";
import { DiaryPoster } from "@/components/diary/diary-poster";
import { Input } from "@/components/ui/input";
import { useSettled } from "@/hooks/use-settled";
import { useT } from "@/hooks/use-t";
import { searchFilms } from "@/lib/api";
import { entryFromFilm } from "@/lib/film/entry";
import { distinct } from "@/lib/film/shelves";
import { filmKey, type DiaryEntry } from "@/lib/film/types";
import { useLibrary } from "@/lib/store/library";
import { cn } from "cn";

const NONE: DiaryEntry[] = [];

/** Any film by name, or one from the open diary while nothing is typed. */
export function FilmSearch({ onPick, compact }: { onPick: (entry: DiaryEntry) => void; compact?: boolean }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const words = useSettled(query.trim());
  const searching = words.length > 1;
  const entries = useLibrary((state) => state.library?.entries) ?? NONE;
  const search = useQuery({ queryKey: ["search", words], queryFn: ({ signal }) => searchFilms(words, signal), enabled: searching });
  const films = searching ? (search.data?.results.map(entryFromFilm) ?? NONE) : distinct(entries).slice(0, compact ? 9 : 24);

  return (
    <div>
      <div className="relative max-w-xl">
        <Search aria-hidden className="absolute top-1/2 left-4.5 size-5 -translate-y-1/2 text-quiet" />
        <Input value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t("Search for any film")} placeholder={t("Search for any film")} className={cn("pl-12", !compact && "h-14 text-lg")} />
      </div>
      <section aria-live="polite" className={compact ? "mt-4" : "mt-8"}>
        {searching && search.isPending && <p className="text-quiet">{t("Searching for “{query}”…", { query: words })}</p>}
        {searching && search.isError && <p className="text-destructive">{t.error(search.error)}</p>}
        {searching && search.data?.results.length === 0 && (
          <p className="max-w-md text-quiet">
            {t(search.data.exactOnly ? "No film is called exactly “{query}”. Type the full title, and add the year if it was remade." : "No films found for “{query}”.", { query: words })}
          </p>
        )}
        {search.data?.exactOnly && searching && <TmdbKeyPrompt className="mt-5 mb-6 max-w-xl" />}
        {!searching && films.length > 0 && <h2 className="mb-4 font-semibold">{t("From your diary")}</h2>}
        <ul className={cn("grid gap-x-3 gap-y-6", compact ? "grid-cols-3" : "grid-cols-3 sm:grid-cols-4 md:grid-cols-6")}>
          {films.map((film) => (
            <li key={filmKey(film)} className="min-w-0">
              <button type="button" onClick={() => onPick(film)} className="block w-full rounded-2xl text-left">
                {searching ? <PosterImage src={film.poster} title={film.title} /> : <DiaryPoster entry={film} />}
                <span className="mt-2 block truncate text-sm font-semibold">{film.title}</span>
                <span className="text-xs text-quiet">{film.year}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
