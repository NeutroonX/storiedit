"use client";

import { useCallback, useState } from "react";
import { CardCanvas } from "@/components/app/card-canvas";
import { useInteractionReducedMotion } from "@/components/ui-interaction-motion";
import { useScene } from "@/hooks/use-scene";
import { useT } from "@/hooks/use-t";
import { useRoom } from "@/hooks/use-tints";
import { composeScene } from "@/lib/card/scene";
import type { SharedCard } from "@/lib/card/share-link";
import { filmCard, isSetTemplate, setCard } from "@/lib/card/templates";
import type { FilmSubject } from "@/lib/card/types";
import { entryFromFilm } from "@/lib/film/entry";

function rebuild(card: SharedCard) {
  const films = card.films.map((film, i) => ({
    ...entryFromFilm({ title: film.t, year: film.y, poster: film.p, slug: null, tmdbId: null, tmdbType: null }),
    id: `shared-${i}`,
    rating: film.r,
  }));
  if (isSetTemplate(card.template)) return setCard(card.template, { title: card.title, films });

  const [film] = films;
  const extra = card.film;
  const subject: FilmSubject = {
    entry: { ...film, watchedOn: extra?.watchedOn ?? null, rewatch: extra?.rewatch ?? false },
    details: extra && {
      ...film,
      backdrop: extra.still,
      tagline: extra.tagline,
      runtime: extra.runtime,
      directors: extra.directors,
      cast: extra.cast,
      genres: extra.genres,
      posters: [],
      backdrops: [],
      logos: [],
      imdbId: null,
    },
    poster: film.poster,
    still: extra?.still ?? null,
    quote: extra?.quote ?? null,
  };
  return filmCard(card.template, subject);
}

export function SharedCardView({ card }: { card: SharedCard }) {
  const [playing, setPlaying] = useState(true);
  const t = useT();
  const reduced = useInteractionReducedMotion();
  useRoom(card.tint, card.films[0].p);
  const scene = useScene(
    useCallback(() => composeScene(card, rebuild(card), { edits: card.edits, detail: 1440 }), [card]),
  );
  return (
    <CardCanvas scene={scene} label={t("{title} card", { title: card.title })} playing={playing && !reduced} onEnded={useCallback(() => setPlaying(false), [])} className="max-h-[78dvh] w-auto max-w-full rounded-3xl shadow-2xl" />
  );
}
