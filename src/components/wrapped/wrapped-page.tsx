"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useSeason } from "@/hooks/use-season";
import { useWho } from "@/hooks/use-who";
import { useWrapped } from "@/hooks/use-wrapped";
import { wrappedSlides, type Show } from "@/lib/card/templates/wrapped";
import type { Library } from "@/lib/film/types";
import { useLibrary } from "@/lib/store/library";
import { BringZip } from "./bring-zip";
import { Overview } from "./overview";
import { Player } from "./player";
import { Reading } from "./reading";

export function WrappedPage({ site }: { site: string }) {
  const router = useRouter();
  const year = useSeason();
  const { library, ready } = useLibrary();
  // Out of season the way in is gone. Whoever kept the address finds the year in their recap.
  const over = ready && year === null;
  useEffect(() => {
    if (over) router.replace("/year");
  }, [over, router]);

  if (!ready || !year) return <main aria-busy className="min-h-dvh" />;
  // Only an export has the whole year. A diary opened by username holds a few films of it.
  if (library?.source !== "export") return <BringZip year={year} why="first" />;
  return <OpenWrapped library={library} year={year} site={site} />;
}

function OpenWrapped({ library, year, site }: { library: Library; year: number; site: string }) {
  const { films, done, w, tints } = useWrapped(library, year);
  // Typing a name does not wait for every slide to be drawn again.
  const who = useDeferredValue(useWho());
  const show = useMemo((): Show | null => w && { w, tints, line: 0, who, site }, [w, tints, who, site]);
  const slides = useMemo(() => (show ? wrappedSlides(show) : []), [show]);
  const [playing, setPlaying] = useState(true);
  const [bringing, setBringing] = useState(false);
  const [index, setIndex] = useState(0);
  const play = (from: number) => {
    setIndex(from);
    setPlaying(true);
    setBringing(false);
  };

  if (bringing) return <BringZip year={year} why="another" onBack={() => setBringing(false)} onOpened={() => play(0)} />;
  if (!films.length) return <BringZip year={year} why="empty" />;
  if (!show) return <Reading year={year} films={films} done={done} />;
  return (
    <>
      <Overview show={show} slides={slides} onPlay={play} onBring={() => setBringing(true)} />
      <Player show={show} slides={slides} index={Math.min(index, slides.length - 1)} onIndex={setIndex} open={playing} onClose={() => setPlaying(false)} />
    </>
  );
}
