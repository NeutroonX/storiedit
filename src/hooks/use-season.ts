import { useSyncExternalStore } from "react";
import { wrappedYear } from "@/lib/film/wrapped";

/** Looks at the date again whenever the reader comes back, since a page can stay open overnight. */
function subscribe(changed: () => void) {
  document.addEventListener("visibilitychange", changed);
  return () => document.removeEventListener("visibilitychange", changed);
}

/** The year Wrapped is about, or null while it is off. Pages are prerendered, so the reader's own date counts only once they have loaded. */
export const useSeason = (): number | null => useSyncExternalStore(subscribe, () => wrappedYear(new Date()), () => null);
