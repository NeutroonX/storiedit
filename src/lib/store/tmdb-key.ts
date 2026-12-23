import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * The reader's own TMDB key. It lives in this browser and is read by `lib/tmdb.ts` alone, which
 * sends it to TMDB and nowhere else. Keep it out of designs, share links, logs and requests to our own server.
 */
interface TmdbKey {
  key: string | null;
  /** TMDB turned the key down, so films are looked up without it. */
  refused: boolean;
  /** The reader chose not to add a key for now, so the home page stops asking. */
  later: boolean;
  save: (key: string) => void;
  forget: () => void;
  refuse: () => void;
  askLater: () => void;
}

export const useTmdbKey = create<TmdbKey>()(
  persist(
    (set) => ({
      key: null,
      refused: false,
      later: false,
      save: (key) => set({ key, refused: false }),
      forget: () => set({ key: null, refused: false }),
      refuse: () => set({ refused: true }),
      askLater: () => set({ later: true }),
    }),
    { name: "storied-it.tmdb-key", skipHydration: true, partialize: ({ key, refused, later }) => ({ key, refused, later }) },
  ),
);
