"use client";

import { Footer } from "@/components/app/footer";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/store/studio";
import { t } from "@/lib/words";
import { FilmSearch } from "./film-search";

export function FilmPicker({ onDone, canCancel }: { onDone: () => void; canCancel: boolean }) {
  const start = useStudio((state) => state.start);
  return (
    <div className="min-h-dvh pb-16">
      <TopBar back={!canCancel}>
        {canCancel && <Button variant="glass" onClick={onDone}>{t("Back to the card")}</Button>}
      </TopBar>
      <main className="mx-auto max-w-7xl px-5 pt-4 sm:px-8">
        <h1 className="display mb-7 text-4xl sm:text-6xl">{t("Pick a film")}</h1>
        <FilmSearch
          onPick={(entry) => {
            start({ kind: "film", entry });
            onDone();
          }}
        />
      </main>
      <Footer />
    </div>
  );
}
