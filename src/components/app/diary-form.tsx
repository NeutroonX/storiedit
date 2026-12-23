"use client";

import { Loader2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOpenDiary } from "@/hooks/use-open-diary";
import { useTypedEarly } from "@/hooks/use-typed-early";
import { explain, t } from "@/lib/words";

/** `example` names a public diary to look around in, for visitors without one at hand. */
export function DiaryForm({ onOpened, example }: { onOpened?: () => void; example?: string }) {
  const [username, setUsername] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const diary = useOpenDiary();
  const errorId = useId();
  const early = useTypedEarly(setUsername);
  const reading = diary.isPending;

  return (
    <form
      className="w-full max-w-md"
      onSubmit={(event) => {
        event.preventDefault();
        if (username.trim()) diary.mutate(username, { onSuccess: onOpened });
      }}
    >
      <div className="flex gap-2">
        <Input
          ref={early}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          aria-label={t("Letterboxd username")}
          aria-invalid={diary.isError}
          aria-describedby={diary.isError ? errorId : undefined}
          placeholder={t("Letterboxd username")}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="h-13"
        />
        <Button type="submit" disabled={reading || !username.trim()} className="h-13">
          {reading && <Loader2 aria-hidden className="animate-spin" />}
          {t("Open diary")}
        </Button>
      </div>
      <input
        ref={file}
        type="file"
        accept=".zip,application/zip"
        aria-label={t("Letterboxd export file")}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const picked = event.target.files?.[0];
          if (picked) diary.mutate(picked, { onSuccess: onOpened });
          event.target.value = "";
        }}
      />
      {diary.isError ? (
        <p id={errorId} role="alert" className="mt-3 text-sm text-destructive">{explain(diary.error)}</p>
      ) : (
        <p className="mt-3 text-sm text-quiet">
          {t("The username shows recent films.")}{" "}
          <button type="button" onClick={() => file.current?.click()} className="rounded-sm text-foreground underline decoration-tint underline-offset-4">
            {t("Open your export ZIP")}
          </button>{" "}
          {t("for every film.")}
        </p>
      )}
      {example && (
        <Button type="button" variant="glass" className="mt-4" disabled={reading} onClick={() => diary.mutate(example)}>
          {t("Look around in @{name}'s diary", { name: example })}
        </Button>
      )}
    </form>
  );
}
