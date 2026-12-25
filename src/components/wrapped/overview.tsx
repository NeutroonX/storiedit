"use client";

import { FileArchive, Play } from "lucide-react";
import { useCallback, useMemo } from "react";
import { CardCanvas } from "@/components/app/card-canvas";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { useScene } from "@/hooks/use-scene";
import { useRoom } from "@/hooks/use-tints";
import { useVisible } from "@/hooks/use-visible";
import { tintOf } from "@/lib/card/templates/wrapped/parts";
import { wrappedScene, type Show, type WrappedSlide } from "@/lib/card/templates/wrapped";
import { posterOf } from "@/lib/film/wrapped";
import { t } from "@/lib/words";
import { Keep } from "./keep";
import { NameOption } from "./name-option";
import { Walking } from "./walking";

/** Longest side of a small slide, in real pixels. */
const SMALL = 640;

interface Props {
  show: Show;
  slides: WrappedSlide[];
  /** Leads to where another export can be opened. */
  onBring: () => void;
  onPlay: (from: number) => void;
}

/** Everything there is of a year: every slide, the ways to keep them, and whose name is on them. */
export function Overview({ show, slides, onBring, onPlay }: Props) {
  const { w } = show;
  const [best] = w.top;
  useRoom(tintOf(show, best), posterOf(best));
  const posters = useMemo(() => w.films.flatMap((seen) => posterOf(seen) ?? []), [w]);

  return (
    <div className="pb-14">
      <TopBar back />
      <main className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-10 lg:grid-cols-[22rem_minmax(0,1fr)] lg:px-8 lg:pt-6">
        <h1 className="sr-only">{t("Your {year} Wrapped", { year: w.year })}</h1>
        <div className="lg:sticky lg:top-8 lg:self-start">
          <Walking figures={String(w.year)} posters={posters} className="h-52 lg:rounded-3xl" />
          <div className="mt-7 space-y-6 px-5 sm:px-8 lg:px-0">
            <NameOption />
            <div className="space-y-2">
              <Button size="lg" className="w-full" onClick={() => onPlay(0)}><Play aria-hidden className="fill-current" />{t("Play again")}</Button>
              <Keep show={show} slides={slides} />
              <Button variant="ghost" className="w-full" onClick={onBring}><FileArchive aria-hidden />{t("Use another ZIP")}</Button>
            </div>
          </div>
        </div>
        <ol aria-label={t("Slides")} className="grid grid-cols-3 gap-2.5 px-5 sm:grid-cols-4 sm:gap-4 sm:px-8 lg:grid-cols-4 lg:px-0 xl:grid-cols-5">
          {slides.map((slide, i) => <li key={slide.id}><Small show={show} slide={slide} onPlay={() => onPlay(i)} /></li>)}
        </ol>
      </main>
    </div>
  );
}

function Small({ show, slide, onPlay }: { show: Show; slide: WrappedSlide; onPlay: () => void }) {
  const [ref, visible] = useVisible<HTMLButtonElement>();
  const compose = useCallback(() => wrappedScene(show, slide, { detail: SMALL }), [show, slide]);
  const scene = useScene(visible ? compose : null, { background: true });
  return (
    <button ref={ref} type="button" aria-label={t("Play {slide}", { slide: t(slide.name) })} onClick={onPlay} className="relative block aspect-9/16 w-full cursor-pointer overflow-hidden rounded-2xl bg-surface after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-white/14 after:ring-inset transition-[scale] duration-300 ease-ios hover:scale-[1.03] active:scale-[0.97] motion-reduce:transition-none sm:rounded-3xl">
      {scene && <CardCanvas scene={scene} label="" resolution={SMALL} />}
    </button>
  );
}
