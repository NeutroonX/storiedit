"use client";

import { useState } from "react";
import { cn } from "cn";
import { proxied } from "@/lib/card/source";
import type { FilmDetails } from "@/lib/film/types";

/** A film's name in its own lettering where that exists, otherwise in ours. */
export function TitleArt({ title, details, className }: { title: string; details: FilmDetails | null | undefined; className?: string }) {
  const [drawn, setDrawn] = useState<string | null>(null);
  const logo = details?.logos[0];
  const ready = logo !== undefined && drawn === logo;
  return (
    // Our lettering holds the place until the film's own has arrived.
    <span className="flex min-h-20 max-w-full items-end sm:min-h-44">
      <span className={ready ? "sr-only" : cn("display text-5xl sm:text-7xl", title.length > 22 && "text-4xl sm:text-6xl")}>{title}</span>
      {logo && (
        // eslint-disable-next-line @next/next/no-img-element -- already resized and cached by the image route
        <img key={logo} src={proxied(logo, 960)} alt="" onLoad={() => setDrawn(logo)} className={cn("h-28 w-auto max-w-full object-contain object-left sm:h-44", className, !ready && "absolute size-px opacity-0")} />
      )}
    </span>
  );
}
