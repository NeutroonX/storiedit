"use client";

import { Check, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { FeedbackKind } from "@/lib/feedback";
import { useFeedback, WAYS } from "./feedback";
import { MadeBy } from "./made-by";
import { TmdbKeyForm } from "./tmdb-key";
import { THEMES, useSettings, type ThemeId } from "@/lib/store/settings";
import { t } from "@/lib/words";

export function SettingsMenu() {
  const { theme, setTheme } = useSettings();
  const ask = useFeedback((state) => state.ask);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="glass" size="icon" aria-label={t("Settings")} data-modal-fallback="">
          <Settings aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t("Settings")} className="max-h-(--radix-popover-content-available-height) w-[min(22rem,calc(100vw-2rem))] overflow-y-auto">
        <p className="mb-2 px-2 text-sm text-quiet">{t("Theme")}</p>
        <ul>
          {(Object.keys(THEMES) as ThemeId[]).map((id) => (
            <li key={id}>
              <button type="button" aria-pressed={theme === id} onClick={() => setTheme(id)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-2 text-left transition-colors hover:bg-raised">
                <span aria-hidden className="size-8 rounded-full border border-white/25" style={{ background: THEMES[id].sample }} />
                <span className="flex-1 font-medium">{t(THEMES[id].name)}</span>
                {theme === id && <Check aria-hidden className="size-5 text-tint" />}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-5 mb-2 px-2 text-sm text-quiet">{t("Your TMDB key")}</p>
        <TmdbKeyForm />
        <ul className="mt-5 border-t pt-3">
          {(Object.keys(WAYS) as FeedbackKind[]).map((kind) => {
            const { name, Icon } = WAYS[kind];
            return (
              <li key={kind}>
                <PopoverClose onClick={() => ask(kind)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-2 text-left font-medium transition-colors hover:bg-raised">
                  <Icon aria-hidden className="mx-1.5 size-5 text-quiet" />{t(name)}
                </PopoverClose>
              </li>
            );
          })}
        </ul>
        <MadeBy className="mt-3 border-t px-2 pt-4 text-sm text-quiet" />
      </PopoverContent>
    </Popover>
  );
}
