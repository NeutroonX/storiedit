"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { cn } from "cn";
import { usePosters } from "@/hooks/use-posters";
import { distinct } from "@/lib/film/shelves";
import type { Library } from "@/lib/film/types";
import { t } from "@/lib/words";
import { Walking } from "./walking";
import { WrappedReady } from "./wrapped-ready";

/** Films whose posters roll past. */
const STRIP = 16;

/** The way into Wrapped from the home page, for as long as the season lasts. */
export function WrappedCard({ library, year, className }: { library: Library; year: number; className?: string }) {
  const films = useMemo(() => distinct(library.entries.filter((entry) => entry.watchedOn?.startsWith(`${year}-`))), [library, year]);
  const posters = usePosters(films.slice(0, STRIP));
  const whole = library.source === "export";
  const n = films.length;

  return (
    <>
      <Link href="/wrapped" className={cn("group glass-bar relative block overflow-hidden rounded-4xl pt-5", className)}>
        <span className="flex items-center justify-between gap-4 px-5">
          <span className="min-w-0">
            <span className="display block text-[clamp(1rem,5.4vw,1.5rem)] whitespace-nowrap">{t(whole ? "Your Wrapped is ready" : "Wrapped is here")}</span>
            <span className="mt-1.5 block text-sm text-quiet">
              {whole ? t(n === 1 ? "{n} film, start to finish" : "{n} films, start to finish", { n }) : t("Open it with your Letterboxd ZIP")}
            </span>
          </span>
          <span aria-hidden className="flex size-13 shrink-0 items-center justify-center rounded-full bg-white text-black transition-[scale] duration-300 ease-ios group-hover:scale-108">
            <Play className="size-5 translate-x-px fill-current" />
          </span>
        </span>
        <Walking figures={String(year)} posters={posters} className="mt-3 h-44" />
      </Link>
      <WrappedReady year={year} films={n} whole={whole} posters={posters} />
    </>
  );
}
