import { useEffect, useRef, useState } from "react";
import type { Scene } from "@/lib/card/paint";

type Compose = () => Promise<Scene>;

/** Small cards are drawn one after another with a breath between them, so a page full of them never blocks a tap. */
let line: Promise<unknown> = Promise.resolve();
function inTurn(work: Compose, wanted: () => boolean): Promise<Scene | null> {
  const turn = line.then(async () => {
    await new Promise((resolve) => setTimeout(resolve));
    return wanted() ? work() : null;
  });
  line = turn.catch(() => undefined);
  return turn;
}

/**
 * Keeps the last finished scene on screen until the next one is ready. Compositions do
 * not pile up: while one runs, only the newest request waits. `compose` must be memoised.
 */
export function useScene(compose: Compose | null, { background = false } = {}): Scene | null {
  const [scene, setScene] = useState<Scene | null>(null);
  const latest = useRef<Compose | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    latest.current = compose;
    if (busy.current || !compose) return;
    busy.current = true;
    void (async () => {
      let done: Compose | null = null;
      for (let work = latest.current; work && work !== done; work = latest.current) {
        const asked: Compose = work;
        try {
          const next = background ? await inTurn(asked, () => latest.current === asked) : await asked();
          if (next && latest.current) setScene(next);
        } catch (error) {
          console.error("Card could not be composed", error);
        }
        done = asked;
      }
      busy.current = false;
    })();
  }, [compose, background]);

  useEffect(() => () => {
    latest.current = null;
  }, []);
  return scene;
}
