"use client";

import { Check, Settings } from "lucide-react";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/hooks/use-t";
import type { Locale } from "@/lib/i18n";
import { MadeBy } from "./made-by";
import { TmdbKeyForm } from "./tmdb-key";
import { THEMES, useSettings, type ThemeId } from "@/lib/store/settings";

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "id", label: "Indonesia" },
];

export function SettingsMenu() {
  const t = useT();
  const { theme, setTheme, locale, setLocale } = useSettings();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="glass" size="icon" aria-label={t("Settings")}>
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
        <p className="mt-4 mb-2 px-2 text-sm text-quiet">{t("Language")}</p>
        <SegmentedControl block label={t("Language")} options={LANGUAGES} value={locale} onValueChange={(value) => setLocale(value as Locale)} />
        <p className="mt-5 mb-2 px-2 text-sm text-quiet">{t("Your TMDB key")}</p>
        <TmdbKeyForm />
        <MadeBy className="mt-5 border-t px-2 pt-4 text-sm text-quiet" />
      </PopoverContent>
    </Popover>
  );
}
