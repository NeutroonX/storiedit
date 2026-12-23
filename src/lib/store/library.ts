import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Library } from "@/lib/film/types";
import { deviceStorage } from "./storage";

interface LibraryState {
  library: Library | null;
  ready: boolean;
  open: (library: Library) => void;
  close: () => void;
}

/**
 * Saved data keeps the prefix it began with, from before the app was renamed, so that nobody loses a diary or a card.
 * This one is read before the first paint, to skip the welcome page. See the root layout. */
const OPEN = "reelroom.open";

export const useLibrary = create<LibraryState>()(
  persist(
    (set) => ({
      library: null,
      ready: false,
      open: (library) => {
        localStorage.setItem(OPEN, "1");
        set({ library });
      },
      close: () => {
        localStorage.removeItem(OPEN);
        set({ library: null });
      },
    }),
    {
      name: "reelroom.library",
      storage: deviceStorage<Pick<LibraryState, "library">>(),
      partialize: ({ library }) => ({ library }),
      onRehydrateStorage: () => () => {
        useLibrary.setState({ ready: true });
        if (!useLibrary.getState().library) delete document.documentElement.dataset.returning;
      },
      skipHydration: true,
    },
  ),
);
