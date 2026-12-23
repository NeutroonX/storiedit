"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/hooks/use-t";
import { useTmdbKey } from "@/lib/store/tmdb-key";
import { checkKey } from "@/lib/tmdb";

const KEYS_PAGE = "https://www.themoviedb.org/settings/api";

/** Adds, shows or removes the reader's own TMDB key. A saved key is never shown again in full. */
export function TmdbKeyForm() {
  const t = useT();
  const id = useId();
  const client = useQueryClient();
  const { key, refused, save, forget } = useTmdbKey();
  const [typed, setTyped] = useState("");
  // Films found with or without a key differ, so everything is looked up afresh.
  const lookUpAgain = () => client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === "film" || queryKey[0] === "search" });
  const adding = useMutation({
    mutationFn: async (wanted: string) => {
      await checkKey(wanted);
      return wanted;
    },
    // The key is held by the store alone, not by the record of this request.
    gcTime: 0,
    onSuccess: (wanted) => {
      save(wanted);
      setTyped("");
      adding.reset();
      void lookUpAgain();
    },
  });

  if (key && !refused) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm">{t("Your key ending in {end} is in use.", { end: key.slice(-4) })}</p>
        <Button
          variant="glass"
          onClick={() => {
            forget();
            void lookUpAgain();
          }}
        >
          {t("Remove")}
        </Button>
      </div>
    );
  }

  const problem = adding.error ? t.error(adding.error) : refused ? t("TMDB no longer accepts your key. Add a new one.") : null;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (typed.trim()) adding.mutate(typed.trim());
      }}
    >
      <div className="flex gap-2">
        <Input
          type="password"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          aria-label={t("Your TMDB key")}
          aria-invalid={problem !== null}
          aria-describedby={id}
          placeholder={t("Paste your key")}
          autoComplete="off"
          spellCheck={false}
        />
        <Button type="submit" className="h-12" disabled={adding.isPending || !typed.trim()}>
          {adding.isPending && <Loader2 aria-hidden className="animate-spin" />}
          {t("Save key")}
        </Button>
      </div>
      <div id={id} className="mt-3 space-y-2 text-sm text-quiet">
        {problem && <p role="alert" className="text-destructive">{problem}</p>}
        <p>{t("It stays in this browser and goes only to TMDB, never to our server or onto your cards and links.")}</p>
        <a href={KEYS_PAGE} target="_blank" rel="noreferrer" className="inline-block rounded-sm text-foreground underline decoration-tint underline-offset-4">{t("Get a free key from TMDB")}</a>
      </div>
    </form>
  );
}

/** Asks for a key where one would help, until there is one. On the home page it can be put off. */
export function TmdbKeyPrompt({ canPutOff = false, className }: { canPutOff?: boolean; className?: string }) {
  const t = useT();
  const { key, refused, later, askLater } = useTmdbKey();
  if ((key && !refused) || (canPutOff && later)) return null;
  return (
    <section className={className}>
      <div className="glass rounded-3xl p-5">
        <h2 className="font-semibold">{t("More posters with your own TMDB key")}</h2>
        <p className="mt-1.5 mb-4 text-sm text-quiet">{t("A free key brings dozens of posters and backgrounds for every film, and search by any part of a title.")}</p>
        <TmdbKeyForm />
        {canPutOff && <Button variant="ghost" className="mt-2 -ml-5" onClick={askLater}>{t("Not now")}</Button>}
      </div>
    </section>
  );
}
