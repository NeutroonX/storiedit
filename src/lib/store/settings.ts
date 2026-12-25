import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Colours of the room around the films. `black` is the site's own look and `film` follows whichever film is in view. Values live in globals.css. */
export const THEMES = {
  black: { name: "True black", sample: "#000000" },
  film: { name: "Follow the film", sample: "linear-gradient(135deg, #e4572e, #7b2ff7 55%, #1d7fd6)" },
  velvet: { name: "Velvet", sample: "linear-gradient(160deg, #6b1846, #d3306a)" },
  slate: { name: "Slate", sample: "linear-gradient(160deg, #34424e, #b9c6d2)" },
  dusk: { name: "Dusk", sample: "linear-gradient(160deg, #243b6e, #e08aa0)" },
} as const;
export type ThemeId = keyof typeof THEMES;

/** How Wrapped says whose year it is. */
export const SIGNS = { both: "Both", name: "Name", username: "Username" } as const;
export type Signs = keyof typeof SIGNS;

interface Settings {
  theme: ThemeId;
  /** The name signed on cards, or null for the diary's own. */
  handle: string | null;
  signs: Signs;
  /** The name in Wrapped, or null for the one that came with the diary. */
  name: string | null;
  /** The last year whose Wrapped was announced. */
  announced: number | null;
  setTheme: (theme: ThemeId) => void;
  setHandle: (handle: string | null) => void;
  setSigns: (signs: Signs) => void;
  setName: (name: string | null) => void;
  setAnnounced: (year: number) => void;
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      theme: "black",
      handle: null,
      signs: "both",
      name: null,
      announced: null,
      setTheme: (theme) => set({ theme }),
      setHandle: (handle) => set({ handle }),
      setSigns: (signs) => set({ signs }),
      setName: (name) => set({ name }),
      setAnnounced: (announced) => set({ announced }),
    }),
    {
      name: "reelroom.settings",
      version: 1,
      // Everyone starts from black once, whatever they had when the site itself was coloured.
      migrate: (saved) => ({ ...(saved as Settings), theme: "black" as const }),
      partialize: ({ theme, handle, signs, name, announced }) => ({ theme, handle, signs, name, announced }),
      // Pages are prerendered; the reader's choices are applied once they load.
      skipHydration: true,
    },
  ),
);
