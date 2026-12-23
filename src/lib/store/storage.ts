import { del, get, set } from "idb-keyval";
import type { PersistStorage, StorageValue } from "zustand/middleware";

/** At most one write in this time, so the steps of a drag are not each saved. */
const PAUSE = 250;

/** IndexedDB, because a full diary export can outgrow localStorage. The first change is written at once and those close behind it together. */
export function deviceStorage<T>(): PersistStorage<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let waiting: { name: string; value: StorageValue<T> } | undefined;
  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    if (!waiting) return;
    void set(waiting.name, waiting.value);
    waiting = undefined;
    timer = setTimeout(flush, PAUSE);
  };
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
    window.addEventListener("pagehide", flush);
  }
  return {
    getItem: async (name) => {
      const saved = await get<StorageValue<T> | string>(name);
      // The first version stored text.
      return typeof saved === "string" ? (JSON.parse(saved) as StorageValue<T>) : (saved ?? null);
    },
    setItem: (name, value) => {
      waiting = { name, value };
      if (timer === undefined) flush();
    },
    removeItem: (name) => del(name),
  };
}
