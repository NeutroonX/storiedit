"use client";

import { usePosters } from "@/hooks/use-posters";
import type { DiaryEntry } from "@/lib/film/types";
import { t } from "@/lib/words";
import { Walking } from "./walking";

/** Films whose posters roll past. */
const STRIP = 24;

/** Shown while the films of the year are looked up. The year is already on its way. */
export function Reading({ year, films, done }: { year: number; films: DiaryEntry[]; done: number }) {
  const posters = usePosters(films.slice(0, STRIP));
  const total = films.length;
  return (
    <main className="flex min-h-dvh flex-col justify-center overflow-hidden">
      <Walking figures={String(year)} posters={posters} className="h-[clamp(15rem,38dvh,24rem)]" />
      <div className="mt-10 px-5 text-center">
        <h1 className="display text-3xl sm:text-4xl">{t("Getting your year ready")}</h1>
        <p role="status" className="mt-3 text-quiet tabular-nums">{t("Reading film {n} of {total}", { n: Math.min(done + 1, total), total })}</p>
      </div>
    </main>
  );
}
