"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { cn } from "cn";
import { DiaryForm } from "@/components/app/diary-form";
import { FeedbackCard } from "@/components/app/feedback";
import { LiveCard } from "@/components/app/live-card";
import { Footer } from "@/components/app/footer";
import { PosterImage } from "@/components/app/poster-image";
import { TopBar } from "@/components/app/top-bar";
import { InviteForm } from "@/components/invite/invite-form";
import { useRoom, useTints } from "@/hooks/use-tints";
import { TEMPLATES, templateIds, type FilmTemplateId } from "@/lib/card/templates";
import { MAKER } from "@/lib/maker";
import type { FilmSubject } from "@/lib/card/types";
import { entryFromFilm } from "@/lib/film/entry";
import type { FilmDetails } from "@/lib/film/types";
import { t } from "@/lib/words";

/** Back to front, with the tilt of each card in the deck. */
const DECK: { template: FilmTemplateId; tilt: string }[] = [
  { template: "tape", tilt: "-rotate-12 -translate-x-[34%] translate-y-[5%] scale-90" },
  { template: "glass", tilt: "rotate-12 translate-x-[34%] translate-y-[5%] scale-90" },
  { template: "framed", tilt: "" },
];
const SHOWN: FilmTemplateId[] = ["marquee", "instant", "slate", "strip", "receipt", "titleCard", "spine", "stub", "seats", "round"];
/** What a visitor, or a search engine, would like to know before asking for an invite. */
const ANSWERS = [
  { title: "How it works", text: "Type your Letterboxd username, pick a film from your diary and choose a style. Save the card as an image or a six-second video, in shapes for stories, posts and wide screens." },
  { title: "Your year in review", text: "See your hours, streaks, directors, genres and favourites from a year of films. Save the recap as slides or as one video. Add your Letterboxd export for your full history." },
  { title: "No password needed", text: "Your Letterboxd username is enough. Your cards are drawn in your browser, and your export file is never uploaded." },
  { title: "How to get in", text: "Storied IT is invite-only for now. Leave your email at the top of this page, and your code comes by email once you are let in." },
];
const LAYOUTS = templateIds("film").length + templateIds("quote").length + templateIds("review").length + templateIds("set").length;

/** `locked` is the same page for visitors who still need an invite. */
export function Landing({ films, locked = false }: { films: FilmDetails[]; locked?: boolean }) {
  const [index, setIndex] = useState(0);
  const film = films[index];
  const [tint] = useTints(film?.poster);
  useRoom(film && tint, film?.poster);
  const subject = useMemo<FilmSubject | null>(
    () => film && { entry: { ...entryFromFilm(film), rating: 4.5 }, details: film, poster: film.poster, still: film.backdrop, quote: null },
    [film],
  );

  return (
    <div data-welcome={locked ? undefined : ""} className={locked ? "pb-12" : "pb-(--nav-space)"}>
      <TopBar locked={locked} />
      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-x-16 gap-y-12 overflow-x-clip px-5 pt-6 sm:px-8 lg:min-h-[calc(100dvh-5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:pt-0 lg:pb-24">
          <div className="min-w-0 max-lg:text-center">
            <h1 className="display text-[clamp(2.75rem,6.4vw,5.75rem)]">{t("Your diary, made for the big screen")}</h1>
            <p className="mt-5 mb-8 max-w-md text-lg text-quiet max-lg:mx-auto">{t("Turn a Letterboxd diary into story cards, short videos and a year in film.")}</p>
            <div className="flex max-lg:justify-center">
              {locked ? <InviteForm /> : <DiaryForm example={MAKER.username} />}
            </div>
          </div>
          {subject && (
            <div className="min-w-0">
              <div className="relative mx-auto aspect-9/16 w-[52vw] max-w-64 lg:max-w-72">
                {DECK.map(({ template, tilt }) => (
                  <LiveCard key={template} subject={subject} tint={tint} template={template} className={cn("absolute inset-0 rounded-4xl shadow-2xl transition-transform duration-500", tilt)} />
                ))}
              </div>
              <ul aria-label={t("Choose a film")} className="relative mx-auto mt-10 flex max-w-56 flex-wrap justify-center gap-3 sm:max-w-none">
                {films.map((item, i) => (
                  <li key={item.slug}>
                    <button type="button" aria-label={item.title} aria-pressed={i === index} onClick={() => setIndex(i)} className={cn("block w-11 overflow-hidden rounded-xl transition-[opacity,scale] duration-300", i === index ? "scale-115" : "opacity-55 hover:opacity-100")}>
                      <PosterImage src={item.poster} title="" detail={240} className="rounded-xl" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {subject && (
          <section className="mx-auto max-w-7xl px-5 pt-20 sm:px-8 lg:pt-4">
            <h2 className="display text-3xl sm:text-5xl">{t("{n} poster styles, all yours to edit", { n: LAYOUTS })}</h2>
            <p className="mt-3 max-w-lg text-quiet">{t("Swap the artwork, change the lettering, add grain or a duotone, and move anything.")}</p>
            <ul tabIndex={0} aria-label={t("Poster styles")} className="no-scrollbar -mx-5 mt-8 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 sm:-mx-8 sm:scroll-px-8 sm:px-8">
              {SHOWN.map((template) => (
                <li key={template} className="w-44 shrink-0 snap-start sm:w-56">
                  <LiveCard subject={subject} tint={tint} template={template} />
                  <p className="mt-3 text-sm font-medium text-quiet">{TEMPLATES[template].name}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {locked && (
          <section className="mx-auto mt-20 grid max-w-7xl gap-x-16 gap-y-10 px-5 sm:grid-cols-2 sm:px-8">
            {ANSWERS.map(({ title, text }) => (
              <div key={title}>
                <h2 className="display text-2xl sm:text-3xl">{t(title)}</h2>
                <p className="mt-3 max-w-lg text-quiet">{t(text)}</p>
              </div>
            ))}
          </section>
        )}

        {!locked && (
          <section className="mx-auto mt-20 max-w-7xl px-5 sm:px-8">
            <Door href="/year" title="Your year, slide by slide" text="Hours, directors, decades and ratings, saved as images or one video. Works best with an export ZIP." art={films[1]?.backdrop} />
          </section>
        )}
        {!locked && <FeedbackCard className="mt-6" />}
      </main>
      <Footer />
    </div>
  );
}

export function Door({ href, title, text, art }: { href: "/year"; title: string; text: string; art: string | null | undefined }) {
  return (
    <Link href={href} className="group glass relative flex min-h-64 flex-col justify-end overflow-hidden rounded-4xl p-6 sm:p-8">
      {art && <PosterImage src={art} title="" detail={960} className="absolute inset-0 aspect-auto size-full rounded-none opacity-70 transition-transform duration-700 group-hover:scale-105" />}
      <span aria-hidden className="absolute inset-0 bg-linear-to-t from-black via-black/60 to-black/10" />
      <span className="relative flex items-end justify-between gap-6">
        <span>
          <span className="display block text-2xl sm:text-3xl">{t(title)}</span>
          <span className="mt-2 block max-w-sm text-quiet">{t(text)}</span>
        </span>
        <span aria-hidden className="flex size-13 shrink-0 items-center justify-center rounded-full bg-white text-black"><ArrowRight className="size-5" /></span>
      </span>
    </Link>
  );
}
