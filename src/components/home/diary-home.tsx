"use client";

import { Info, WandSparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "cn";
import { Fact } from "@/components/app/chip";
import { PosterImage } from "@/components/app/poster-image";
import { Stars } from "@/components/app/stars";
import { TitleArt } from "@/components/app/title-art";
import { TmdbKeyPrompt } from "@/components/app/tmdb-key";
import { FeedbackCard } from "@/components/app/feedback";
import { Footer } from "@/components/app/footer";
import { TopBar } from "@/components/app/top-bar";
import { DiaryPoster } from "@/components/diary/diary-poster";
import { Button } from "@/components/ui/button";
import { WrappedCard } from "@/components/wrapped/wrapped-card";
import { useFilm } from "@/hooks/use-film";
import { useSeason } from "@/hooks/use-season";
import { useStart } from "@/hooks/use-start";
import { useRoom, useTints } from "@/hooks/use-tints";
import { formatDate, formatRuntime } from "@/lib/card/templates/parts";
import { bestPoster } from "@/lib/film/entry";
import { distinct, SHELVES, type ShelfId } from "@/lib/film/shelves";
import type { DiaryEntry, Library } from "@/lib/film/types";
import { t } from "@/lib/words";
import { Door } from "./landing";

const FEATURED = 7;
const ROW = 14;
const ROWS: ShelfId[] = ["loved", "best", "reviews", "rewatches"];
export const filmHref = (entry: DiaryEntry) => ({ pathname: "/film", query: { id: entry.id } }) as const;

export function DiaryHome({ library }: { library: Library }) {
  const start = useStart();
  const season = useSeason();
  const films = useMemo(() => distinct(library.entries), [library]);
  const featured = films.slice(0, FEATURED);
  const [index, setIndex] = useState(0);
  const entry = featured[Math.min(index, featured.length - 1)];
  const { data: details } = useFilm(entry);
  const poster = bestPoster(entry, details);
  const [tint] = useTints(poster);
  useRoom(tint, poster);

  return (
    <div className="pb-(--nav-space)">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-1 h-[86dvh] overflow-hidden max-lg:hidden">
        {details?.backdrop && <PosterImage key={details.backdrop} src={details.backdrop} title="" detail={1440} eager className="melt-side ml-auto aspect-auto h-full w-[82%] rounded-none object-top" />}
      </div>
      <TopBar />
      <main>
        <section className="relative mx-auto max-w-7xl lg:flex lg:min-h-[74dvh] lg:flex-col lg:justify-end lg:px-8">
          {season && <WrappedCard library={library} year={season} className="mx-5 mt-1 mb-7 sm:mx-8 lg:mx-0 lg:mb-10 lg:w-96 xl:absolute xl:right-8 xl:bottom-0 xl:m-0" />}
          <Carousel films={featured} index={index} onIndex={setIndex} />
          <div className="px-5 max-lg:mt-6 max-lg:text-center sm:px-8 lg:px-0">
            <h1 className="flex max-w-3xl items-end max-lg:mx-auto max-lg:justify-center">
              <TitleArt title={entry.title} details={details} className="max-lg:max-h-20 max-lg:object-center" />
            </h1>
            <ul className="mt-5 flex flex-wrap gap-2 max-lg:justify-center">
              {[entry.year, details?.runtime && formatRuntime(details.runtime), ...(details?.genres.slice(0, 2) ?? [])].map((fact) => fact && <Fact key={fact}>{fact}</Fact>)}
            </ul>
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-quiet max-lg:justify-center">
              <Stars rating={entry.rating} />
              {entry.watchedOn && <span>{t("Watched {date}", { date: formatDate(entry.watchedOn, "long")! })}</span>}
            </p>
            <div className="mt-6 flex gap-2.5 max-lg:justify-center">
              <Button size="lg" className="max-lg:max-w-72 max-lg:flex-1" onClick={() => start({ kind: "film", entry })}>
                <WandSparkles aria-hidden />
                {t("Make its card")}
              </Button>
              <Button asChild variant="light" size="icon-lg">
                <Link href={filmHref(entry)} aria-label={t("About {title}", { title: entry.title })}><Info aria-hidden /></Link>
              </Button>
            </div>
          </div>
          <ul aria-label={t("Latest films")} className="no-scrollbar mt-10 flex gap-3 overflow-x-auto p-1 max-lg:hidden">
            {featured.map((film, i) => (
              <li key={film.id} className="w-24 shrink-0">
                <button type="button" aria-label={film.title} aria-pressed={film === entry} onClick={() => setIndex(i)} className={cn("block w-full rounded-2xl transition-opacity duration-300", film === entry ? "outline-2 outline-offset-2 outline-white" : "opacity-60 hover:opacity-100")}>
                  <DiaryPoster entry={film} />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <TmdbKeyPrompt canPutOff className="mx-auto mt-10 max-w-7xl px-5 sm:px-8 *:max-w-xl" />

        {ROWS.map((id) => <Row key={id} id={id} films={films.filter(SHELVES[id].test)} />)}

        <section className="mx-auto mt-14 max-w-7xl px-5 sm:px-8">
          <Door href="/year" title="Your year, slide by slide" text="Hours, directors, decades and ratings, saved as images or one video. Works best with an export ZIP." art={details?.backdrop} />
        </section>
        <FeedbackCard className="mt-6" />
      </main>
      <Footer />
    </div>
  );
}

/** Phone only: swipe through the latest films, neighbours peeking in from both sides. */
function Carousel({ films, index, onIndex }: { films: DiaryEntry[]; index: number; onIndex: (index: number) => void }) {
  const track = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = track.current;
    if (!list) return;
    const observer = new IntersectionObserver(
      (seen) => {
        for (const { isIntersecting, target } of seen) if (isIntersecting) onIndex([...list.children].indexOf(target));
      },
      // Only the slide crossing the middle of the track counts.
      { root: list, rootMargin: "0px -49% 0px -49%" },
    );
    for (const slide of list.children) observer.observe(slide);
    return () => observer.disconnect();
  }, [films.length, onIndex]);

  return (
    <div className="lg:hidden">
      <ul ref={track} tabIndex={0} aria-label={t("Latest films")} className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-[16vw] pt-2">
        {films.map((film, i) => (
          <li key={film.id} className="steps-back w-[68vw] shrink-0 snap-center">
            <Link href={filmHref(film)} aria-label={film.title} className="block rounded-4xl">
              <DiaryPoster entry={film} detail={960} eager={i === 0} className="max-h-[44dvh] rounded-4xl" />
            </Link>
          </li>
        ))}
      </ul>
      <div aria-hidden className="mt-4 flex justify-center gap-1.5">
        {films.map((film, i) => <span key={film.id} className={cn("h-1.5 rounded-full", i === index ? "w-6 bg-tint" : "w-1.5 bg-white/35")} />)}
      </div>
    </div>
  );
}

function Row({ id, films }: { id: ShelfId; films: DiaryEntry[] }) {
  if (films.length < 2) return null;
  return (
    <section className="mx-auto mt-12 max-w-7xl">
      <div className="flex items-baseline justify-between px-5 sm:px-8">
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{t(SHELVES[id].name)}</h2>
        <Link href={{ pathname: "/diary", query: { show: id } }} aria-label={`${t("See all")}: ${t(SHELVES[id].name)}`} className="rounded-md text-sm text-quiet underline-offset-4 hover:text-foreground hover:underline">{t("See all")}</Link>
      </div>
      <ul className="no-scrollbar mt-4 flex gap-3 overflow-x-auto px-5 py-1 sm:gap-4 sm:px-8">
        {films.slice(0, ROW).map((film) => (
          <li key={film.id} className="w-32 shrink-0 sm:w-40">
            <Link href={filmHref(film)} className="group block rounded-2xl">
              <DiaryPoster entry={film} className="transition-opacity group-hover:opacity-80" />
              <span className="mt-2.5 block truncate text-sm font-semibold">{film.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
