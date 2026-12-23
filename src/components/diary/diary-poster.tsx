"use client";

import { PosterImage } from "@/components/app/poster-image";
import { useFilm } from "@/hooks/use-film";
import { useVisible } from "@/hooks/use-visible";
import type { DiaryEntry } from "@/lib/film/types";

/** Exports carry no artwork, so a missing poster is looked up once its tile scrolls near. */
export function DiaryPoster({ entry, detail, eager, className }: { entry: DiaryEntry; detail?: number; eager?: boolean; className?: string }) {
  const [tile, near] = useVisible<HTMLSpanElement>();
  const { data } = useFilm(entry, entry.poster === null && near);
  return (
    <span ref={tile} className="block">
      <PosterImage src={entry.poster ?? data?.poster} title={entry.title} detail={detail} eager={eager} className={className} />
    </span>
  );
}
