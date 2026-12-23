import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Locale } from "@/lib/i18n";

/** Colours of the room around the films. `black` is the site's own look and `film` follows whichever film is in view. Values live in globals.css. */
export const THEMES = {
  black: { name: "True black", sample: "#000000" },
  film: { name: "Follow the film", sample: "linear-gradient(135deg, #e4572e, #7b2ff7 55%, #1d7fd6)" },
  velvet: { name: "Velvet", sample: "linear-gradient(160deg, #6b1846, #d3306a)" },
  slate: { name: "Slate", sample: "linear-gradient(160deg, #34424e, #b9c6d2)" },
  dusk: { name: "Dusk", sample: "linear-gradient(160deg, #243b6e, #e08aa0)" },
} as const;
export type ThemeId = keyof typeof THEMES;

interface Settings {
  locale: Locale;
  theme: ThemeId;
  /** The name signed on cards, or null for the diary's own. */
  handle: string | null;
  setLocale: (locale: Locale) => void;
  setTheme: (theme: ThemeId) => void;
  setHandle: (handle: string | null) => void;
}

const preferred = (): Locale => (navigator.language.toLowerCase().startsWith("id") ? "id" : "en");

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      locale: "en",
      theme: "black",
      handle: null,
      setLocale: (locale) => set({ locale }),
      setTheme: (theme) => set({ theme }),
      setHandle: (handle) => set({ handle }),
    }),
    {
      name: "reelroom.settings",
      version: 1,
      // Everyone starts from black once, whatever they had when the site itself was coloured.
      migrate: (saved) => ({ ...(saved as Settings), theme: "black" as const }),
      partialize: ({ locale, theme, handle }) => ({ locale, theme, handle }),
      // Pages are prerendered in English; the reader's choices are applied once they load.
      skipHydration: true,
      merge: (saved, state) => ({ ...state, locale: preferred(), ...(saved as Partial<Settings> | undefined) }),
    },
  ),
);
