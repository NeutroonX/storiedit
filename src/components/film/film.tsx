"use client";

import { Heart, RotateCcw, WandSparkles } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { Fact } from "@/components/app/chip";
import { LiveCard } from "@/components/app/live-card";
import { NoDiary } from "@/components/app/no-diary";
import { PosterImage } from "@/components/app/poster-image";
import { Stars } from "@/components/app/stars";
import { TitleArt } from "@/components/app/title-art";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { useFilm } from "@/hooks/use-film";
import { useStart } from "@/hooks/use-start";
import { useT } from "@/hooks/use-t";
import { useRoom, useTints } from "@/hooks/use-tints";
import { TEMPLATES, type FilmTemplateId } from "@/lib/card/templates";
import { formatDate, formatRuntime } from "@/lib/card/templates/parts";
import type { FilmSubject } from "@/lib/card/types";
import { COVER_IDS, COVERS, nameMade } from "@/lib/card/made/name";
import { bestPoster, creditOf } from "@/lib/film/entry";
import { excerpt } from "@/lib/film/excerpt";
import type { DiaryEntry } from "@/lib/film/types";
import type { Message } from "@/lib/i18n";
import { useLibrary } from "@/lib/store/library";

const STYLES: FilmTemplateId[] = ["framed", "glass", "titleCard", "tape", "strip", "instant", "oneSheet", "slate"];

export function Film() {
  const { library, ready } = useLibrary();
  const id = useSearchParams().get("id");
  if (!ready) return <main aria-busy className="min-h-dvh" />;
  const entry = library?.entries.find((film) => film.id === id);
  if (!entry) return <NoDiary title="Not in this diary" text="That film belongs to a diary that is no longer open. Open it again to see it." />;
  return <FilmDetail key={entry.id} entry={entry} />;
}

function FilmDetail({ entry }: { entry: DiaryEntry }) {
  const t = useT();
  const start = useStart();
  const { data } = useFilm(entry);
  const details = data ?? null;
  const poster = bestPoster(entry, details);
  const still = details?.backdrop ?? null;
  const [tint] = useTints(poster);
  useRoom(tint, poster);
  const subject = useMemo<FilmSubject>(() => ({ entry, details, poster, still, quote: excerpt(entry.review) }), [entry, details, poster, still]);

  return (
    <div className="pb-(--nav-space)">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-1 h-[64dvh] overflow-hidden lg:h-[88dvh]">
        {/* Stills carry no lettering of their own, so the title can sit on them. */}
        {(still || details) && <PosterImage src={still ?? poster} title="" detail={1440} eager className="melt aspect-auto h-full rounded-none lg:melt-side lg:ml-auto lg:w-[82%] lg:object-top" />}
      </div>
      <TopBar back />
      <main className="mx-auto max-w-7xl px-5 sm:px-8">
        <section className="flex min-h-[calc(66dvh-4rem)] items-end gap-5 lg:min-h-[68dvh]">
          <div className="min-w-0 flex-1">
            <h1><TitleArt title={entry.title} details={details} className="max-lg:max-h-28" /></h1>
            <ul className="mt-5 flex flex-wrap gap-2">
              {[entry.year, details?.runtime && formatRuntime(details.runtime, t.locale), ...(details?.genres.slice(0, 3) ?? [])].map((fact) => fact && <Fact key={fact}>{fact}</Fact>)}
            </ul>
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <Stars rating={entry.rating} />
              {entry.watchedOn && <span>{t("Watched {date}", { date: formatDate(entry.watchedOn, t.locale, "long")! })}</span>}
              {entry.rewatch && <span className="flex items-center gap-1.5 text-quiet"><RotateCcw aria-hidden className="size-4" />{t("Rewatch")}</span>}
              {entry.liked && <span className="flex items-center gap-1.5 text-quiet"><Heart aria-hidden className="size-4" fill="currentColor" />{t("Loved")}</span>}
            </p>
            {details?.tagline && <p className="mt-4 max-w-xl text-lg text-quiet">{details.tagline}</p>}
            <Button size="lg" className="mt-6 max-sm:w-full" onClick={() => start({ kind: "film", entry })}>
              <WandSparkles aria-hidden />
              {t("Make its card")}
            </Button>
          </div>
        </section>

        <Section title="Start from a style">
          <ul className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 py-1 sm:-mx-8 sm:gap-4 sm:px-8">
            {STYLES.map((template) => (
              <li key={template} className="w-36 shrink-0 sm:w-44">
                <button type="button" aria-label={t("{layout} card for {title}", { layout: TEMPLATES[template].name, title: entry.title })} onClick={() => start({ kind: "film", entry }, { template })} className="block w-full rounded-3xl text-left transition-opacity hover:opacity-85">
                  <LiveCard subject={subject} tint={tint} template={template} detail={640} />
                  <span aria-hidden className="mt-2.5 block text-sm font-medium text-quiet">{TEMPLATES[template].name}</span>
                </button>
              </li>
            ))}
          </ul>
        </Section>

        {entry.review && (
          <Section title="Your review">
            <p className="glass max-w-3xl rounded-3xl p-6 text-lg leading-relaxed whitespace-pre-line">{entry.review}</p>
          </Section>
        )}

        {details && (details.directors.length > 0 || details.cast.length > 0) && (
          <Section title="People">
            <dl className="glass grid max-w-3xl gap-5 rounded-3xl p-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              {details.directors.length > 0 && <Names term="Directed by" names={details.directors} />}
              {details.cast.length > 0 && <Names term="Starring" names={details.cast} />}
            </dl>
          </Section>
        )}

        <Section title="Designed for this film">
          <ul className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 py-1 sm:-mx-8 sm:gap-4 sm:px-8">
            {COVER_IDS.map((style) => {
              const src = nameMade({ style, color: tint, title: entry.title, credit: creditOf(entry, details), picture: still ?? poster });
              return (
                <li key={style} className="w-32 shrink-0 sm:w-40">
                  <button type="button" aria-label={t("{style} poster for {title}", { style: COVERS[style], title: entry.title })} onClick={() => start({ kind: "film", entry }, { poster: src, template: "framed" })} className="block w-full rounded-2xl text-left transition-opacity hover:opacity-85">
                    <PosterImage src={src} title="" />
                    <span aria-hidden className="mt-2.5 block text-sm font-medium text-quiet">{COVERS[style]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Section>
        {details && details.posters.length > 0 && (
          <Section title="Posters">
            <Pictures sources={details.posters} name={entry.title} onPick={(src) => start({ kind: "film", entry }, { poster: src })} />
          </Section>
        )}
        {details && details.backdrops.length > 0 && (
          <Section title="Stills">
            <Pictures sources={details.backdrops} name={entry.title} wide onPick={(src) => start({ kind: "film", entry }, { still: src })} />
          </Section>
        )}
      </main>
    </div>
  );
}

function Section({ title, children }: { title: Message; children: React.ReactNode }) {
  const t = useT();
  return (
    <section className="mt-12">
      <h2 className="mb-4 text-xl font-bold tracking-tight sm:text-2xl">{t(title)}</h2>
      {children}
    </section>
  );
}

function Names({ term, names }: { term: Message; names: string[] }) {
  const t = useT();
  return (
    <div>
      <dt className="text-sm text-quiet">{t(term)}</dt>
      <dd className="mt-1 font-medium">{names.join(", ")}</dd>
    </div>
  );
}

function Pictures({ sources, name, wide, onPick }: { sources: string[]; name: string; wide?: boolean; onPick: (src: string) => void }) {
  const t = useT();
  return (
    <ul className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 py-1 sm:-mx-8 sm:gap-4 sm:px-8">
      {sources.map((src, i) => (
        <li key={src} className={wide ? "w-72 shrink-0 sm:w-96" : "w-32 shrink-0 sm:w-40"}>
          <button type="button" aria-label={t(wide ? "Make a card of {title} with still {n}" : "Make a card of {title} with poster {n}", { title: name, n: i + 1 })} onClick={() => onPick(src)} className="block w-full rounded-2xl transition-opacity hover:opacity-85">
            <PosterImage src={src} title="" detail={wide ? 960 : 480} className={wide ? "aspect-video" : undefined} />
          </button>
        </li>
      ))}
    </ul>
  );
}
