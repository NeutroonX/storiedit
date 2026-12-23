"use client";

import { useMutation } from "@tanstack/react-query";
import { ImageDown, Loader2 } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { CardCanvas } from "@/components/app/card-canvas";
import { PosterImage } from "@/components/app/poster-image";
import { TopBar } from "@/components/app/top-bar";
import { DiaryPoster } from "@/components/diary/diary-poster";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWithPosters } from "@/hooks/use-card";
import { useFilm } from "@/hooks/use-film";
import { useScene } from "@/hooks/use-scene";
import { useT } from "@/hooks/use-t";
import { useRoom, useTints } from "@/hooks/use-tints";
import { fetchDiary } from "@/lib/api";
import { renderPng, shareOrSave } from "@/lib/card/export";
import { composeScene } from "@/lib/card/scene";
import { PLAIN } from "@/lib/card/style";
import { formatRating } from "@/lib/card/templates/parts";
import { matchCard } from "@/lib/card/templates/recap";
import { bestPoster } from "@/lib/film/entry";
import { compareTaste, type MatchResult, type SharedFilm } from "@/lib/film/match";
import type { FilmDetails, Library } from "@/lib/film/types";
import { useLibrary } from "@/lib/store/library";

const clean = (name: string) => name.trim().replace(/^@/, "").toLowerCase();

interface Compared {
  names: [string, string];
  result: MatchResult;
}

/** `films` light the page for visitors who have not opened a diary. */
export function Match({ films }: { films: FilmDetails[] }) {
  const { library, ready } = useLibrary();
  if (!ready) return <main aria-busy className="min-h-dvh" />;
  return <Comparison library={library} films={films} />;
}

function Comparison({ library, films }: { library: Library | null; films: FilmDetails[] }) {
  const t = useT();
  const latest = library?.entries[0] ?? null;
  const { data: found } = useFilm(latest);
  const film = latest ? found : films[0];
  const poster = latest ? bestPoster(latest, found) : film?.poster;
  const [tint] = useTints(poster);
  useRoom(tint, poster);

  const [first, setFirst] = useState(library?.username ?? "");
  const [second, setSecond] = useState("");

  const compare = useMutation({
    mutationFn: async (): Promise<Compared> => {
      const names: [string, string] = [clean(first), clean(second)];
      if (names[0] === names[1]) throw new Error("Use two different usernames.");
      // An open diary may be a full export, which beats the short public feed.
      const open = (name: string) => (library && clean(library.username) === name ? library : fetchDiary(name));
      const [a, b] = await Promise.all(names.map(open));
      return { names, result: compareTaste(a.entries, b.entries) };
    },
  });

  return (
    <div className="min-h-dvh pb-(--nav-space)">
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-1 h-[86dvh] overflow-hidden max-lg:hidden">
      {film?.backdrop && <PosterImage src={film.backdrop} title="" detail={1440} eager className="melt-side ml-auto aspect-auto h-full w-[82%] rounded-none object-top" />}
    </div>
    <TopBar />
    <main className="mx-auto max-w-7xl px-5 pt-6 sm:px-8">
      <h1 className="display text-5xl sm:text-7xl">{t("Same seat, other taste")}</h1>
      <form
        className="mt-8 flex max-w-2xl flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          compare.mutate();
        }}
      >
        {([["First username", first, setFirst], ["Second username", second, setSecond]] as const).map(([label, value, change]) => (
          <Input key={label} aria-label={t(label)} placeholder={t(label)} value={value} onChange={(event) => change(event.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-13" />
        ))}
        <Button type="submit" disabled={!first.trim() || !second.trim() || compare.isPending} size="lg">
          {compare.isPending && <Loader2 aria-hidden className="animate-spin" />}
          {t("Compare")}
        </Button>
      </form>
      <p className="mt-3 max-w-xl text-sm text-quiet">{t("Public feeds hold recent films only. If your export ZIP is open, all of your films count.")}</p>
      {compare.isError && <p role="alert" className="mt-5 text-destructive">{t.error(compare.error)}</p>}
      {compare.data && <Outcome key={compare.data.names.join()} {...compare.data} />}
    </main>
    </div>
  );
}

function Outcome({ names, result }: Compared) {
  const t = useT();
  const { shared, score, ratedTogether } = result;
  if (!shared.length) {
    return <p className="mt-14 max-w-md text-lg">{t("No film appears in both diaries. With recent films only, that is common: try with your export ZIP open.")}</p>;
  }
  return (
    <div className="mt-16 grid gap-14 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0">
        <p className="display text-8xl text-tint sm:text-[11rem]">{score === null ? shared.length : `${score}%`}</p>
        <p className="mt-3 max-w-md text-lg">
          {score === null
            ? t(shared.length === 1 ? "film in common, but only {n} rated by you both. A score needs three." : "films in common, but only {n} rated by you both. A score needs three.", { n: ratedTogether })
            : t("alike, from {n} films you both rated.", { n: ratedTogether })}
        </p>
        <h2 className="mt-12 text-xl font-bold tracking-tight sm:text-2xl">{t("In both diaries")}</h2>
        <ul className="mt-5 grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 lg:grid-cols-5">
          {shared.slice(0, 40).map((pair) => <Shared key={pair.film.id} pair={pair} />)}
        </ul>
      </div>
      {score !== null && <ResultCard names={names} result={result} />}
    </div>
  );
}

function Shared({ pair }: { pair: SharedFilm }) {
  const t = useT();
  const rating = (value: number | null) => (value === null ? t("unrated") : formatRating(value));
  return (
    <li className="min-w-0">
      <DiaryPoster entry={pair.film} />
      <p className="mt-2 truncate text-sm font-medium">{pair.film.title}</p>
      <p className="text-xs text-quiet">{t("{a} and {b}", { a: rating(pair.a), b: rating(pair.b) })}</p>
    </li>
  );
}

function ResultCard({ names, result }: Compared) {
  const t = useT();
  const { locale } = t;
  const films = useMemo(() => [...result.agree, ...result.clash].map((pair) => pair.film), [result]);
  const filled = useWithPosters(films);
  const [tint] = useTints(filled[0]?.poster);
  useRoom(tint, filled[0]?.poster);

  const scene = useScene(
    useCallback(() => {
      const poster = new Map(filled.map((film) => [film.id, film.poster]));
      const fill = (pairs: SharedFilm[]) => pairs.map((pair) => ({ ...pair, film: { ...pair.film, poster: poster.get(pair.film.id) ?? null } }));
      return composeScene({ ...PLAIN, format: "story", tint, logo: null, handle: null, locale }, (stage) =>
        matchCard(stage, names, { ...result, agree: fill(result.agree), clash: fill(result.clash) }),
      );
    }, [filled, tint, names, result, locale]),
  );

  const share = async () => {
    try {
      const file = new File([await renderPng(scene!)], `${names.join("-and-")}.png`, { type: "image/png" });
      if ((await shareOrSave([file])) === "saved") toast.success(t("Image saved"));
    } catch (error) {
      toast.error(t.error(error));
    }
  };

  return (
    <div>
      <CardCanvas scene={scene} label={t("Match card for {names}", { names: t("{a} and {b}", { a: names[0], b: names[1] }) })} className="aspect-9/16 rounded-3xl shadow-2xl" />
      <Button size="lg" className="mt-4 w-full" disabled={!scene} onClick={share}>
        <ImageDown aria-hidden />
        {t("Share the result")}
      </Button>
    </div>
  );
}
