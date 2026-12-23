import { useQueries, useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { measureLogo } from "@/lib/card/art";
import { composeScene } from "@/lib/card/scene";
import { filmCard, isSetTemplate, setCard, type TemplateId } from "@/lib/card/templates";
import type { FormatId } from "@/lib/card/types";
import { excerpt } from "@/lib/film/excerpt";
import type { DiaryEntry } from "@/lib/film/types";
import { useSettings } from "@/lib/store/settings";
import type { Design, Subject } from "@/lib/store/studio";
import { filmQuery, useFilm } from "./use-film";
import { useHandle } from "./use-handle";
import { useTints } from "./use-tints";

const NO_FILMS: DiaryEntry[] = [];

/** Entries with their posters filled in, looking up the ones an export left out. */
export function useWithPosters(films: DiaryEntry[]): DiaryEntry[] {
  return useQueries({
    queries: films.map((film) => ({ ...filmQuery(film), enabled: film.poster === null })),
    combine: useCallback(
      (results: { data?: { poster: string | null } }[]) =>
        films.map((film, i) => (film.poster ? film : { ...film, poster: results[i]?.data?.poster ?? null })),
      [films],
    ),
  });
}

/** Everything the studio needs to draw a subject: its art, its colours and a composer per layout. */
export function useCard(subject: Subject, design: Design) {
  const handle = useHandle();
  const locale = useSettings((state) => state.locale);
  const entry = subject.kind === "film" ? subject.entry : null;
  const { data: details, isPending, isError } = useFilm(entry);
  const films = useWithPosters(subject.kind === "set" ? subject.films : NO_FILMS);

  const poster = design.poster ?? details?.poster ?? entry?.poster ?? films[0]?.poster ?? null;
  const still = design.still ?? details?.backdrop ?? null;
  const tints = useTints(poster);
  const stillTints = useTints(still);
  const tint = design.tint ?? tints[0];
  const { data: logo = null } = useQuery({ queryKey: ["logo", design.logo], queryFn: () => measureLogo(design.logo!), enabled: design.logo !== null });

  const { voice, show, rating, treatment, grade, frame, words, extras, ground } = design;
  const title = subject.kind === "set" ? subject.title : "";

  const build = useMemo(() => {
    const film = entry && { entry, details: details ?? null, poster, still, quote: excerpt(entry.review) };
    return (template: TemplateId) =>
      isSetTemplate(template) ? setCard(template, { title, films }) : film ? filmCard(template, film) : () => [];
  }, [entry, details, poster, still, title, films]);

  const compose = useCallback(
    (template: TemplateId, format: FormatId, detail?: number) =>
      composeScene({ voice, show, rating, treatment, grade, frame, words, extras, ground, tint, format, locale, logo, handle }, build(template), { detail }),
    [voice, show, rating, treatment, grade, frame, words, extras, ground, tint, locale, logo, handle, build],
  );

  return {
    compose,
    details: details ?? null,
    loading: entry !== null && isPending,
    artMissing: isError,
    tint,
    tints: useMemo(() => [...new Set([...tints, ...stillTints])].slice(0, 7), [tints, stillTints]),
    poster,
    still,
    logo,
    handle,
    /** The films on a set card, with looked-up posters. */
    films,
  };
}
export type Card = ReturnType<typeof useCard>;
