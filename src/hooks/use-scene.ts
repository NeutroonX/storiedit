import { useEffect, useRef, useState } from "react";
import type { Scene } from "@/lib/card/paint";

type Compose = () => Promise<Scene>;

/** How long newer work waits for the work before it, whose picture may be slow to arrive. */
const PATIENCE = 250;
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Small cards are drawn one after another with a breath between them, so a page full of them never blocks a tap. */
let line: Promise<unknown> = Promise.resolve();
function inTurn(work: Compose, wanted: () => boolean): Promise<Scene | null> {
  // Boxed, so that the next in line can stop waiting for a slow picture.
  const turn = line.then(async () => {
    await pause(0);
    return { scene: wanted() ? work() : null };
  });
  line = turn.then(({ scene }) => Promise.race([scene, pause(PATIENCE)])).catch(() => undefined);
  return turn.then(({ scene }) => scene);
}

interface SceneState {
  scene: Scene | null;
  /** The scene asked for last is not on screen yet. */
  loading: boolean;
  /** Composes the same card again, for pictures that did not arrive. */
  retry: () => void;
}

/**
 * Keeps the last finished scene on screen until the next one is ready. Compositions do
 * not pile up: while one runs, only the newest request waits, and not for long, since the
 * newest choice must never be held up by a picture nobody wants any more.
 * `compose` must be memoised.
 */
export function useSceneState(compose: Compose | null, { background = false } = {}): SceneState {
  const [shown, setShown] = useState<{ scene: Scene | null; of: Compose | null }>({ scene: null, of: null });
  const [again, setAgain] = useState<{ of: Compose; work: Compose } | null>(null);
  const wanted = compose && again?.of === compose ? again.work : compose;
  const latest = useRef<Compose | null>(null);
  const running = useRef<{ of: Compose; abandon: () => void } | null>(null);

  useEffect(() => {
    latest.current = wanted;
    if (!wanted) return;
    if (running.current) {
      if (running.current.of === wanted) return;
      const timer = setTimeout(running.current.abandon, PATIENCE);
      return () => clearTimeout(timer);
    }
    void (async () => {
      let done: Compose | null = null;
      for (let work = latest.current; work && work !== done; work = latest.current) {
        const asked: Compose = work;
        const abandoned = new Promise<null>((resolve) => {
          running.current = { of: asked, abandon: () => resolve(null) };
        });
        const composing = background ? inTurn(asked, () => latest.current === asked) : asked();
        const next = await Promise.race([composing, abandoned]).catch((error) => {
          console.error("Card could not be composed", error);
          return null;
        });
        if (latest.current && (next || latest.current === asked)) setShown((last) => ({ scene: next ?? last.scene, of: asked }));
        done = asked;
      }
      running.current = null;
    })();
  }, [wanted, background]);

  useEffect(() => () => {
    latest.current = null;
  }, []);

  return {
    scene: shown.scene,
    loading: wanted !== null && shown.of !== wanted,
    retry: () => compose && setAgain({ of: compose, work: () => compose() }),
  };
}

export const useScene = (compose: Compose | null, options?: { background?: boolean }) => useSceneState(compose, options).scene;
