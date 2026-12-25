"use client";

import { useCallback, useEffect, useRef } from "react";
import { useInteractionReducedMotion } from "@/components/ui-interaction-motion";
import { useScene } from "@/hooks/use-scene";
import { paint } from "@/lib/card/paint";
import { wrappedScene, type Show, type WrappedSlide } from "@/lib/card/templates/wrapped";

/** Longest side it is drawn at while it plays, in real pixels. */
const DETAIL = 1440;
/** The longest step between two frames, so that a page left in the background does not skip ahead. */
const LONGEST = 0.1;

interface Props {
  show: Show;
  slide: WrappedSlide;
  /** Only the slide in front plays. The others stand as they end. */
  front: boolean;
  playing: boolean;
  /** How far it has played, from 0 to 1. */
  onPlayed: (share: number) => void;
  onEnded: () => void;
}

/** One slide on a canvas of its own. It is composed as soon as it is mounted, which is some slides ahead of its turn. */
export function SlideFilm({ show, slide, front, playing, onPlayed, onEnded }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const time = useRef(0);
  const calm = useInteractionReducedMotion();
  const scene = useScene(useCallback(() => wrappedScene(show, slide, { detail: DETAIL }), [show, slide]));
  const { seconds, says } = slide;

  // Whoever comes back to a slide sees it from its beginning.
  useEffect(() => {
    time.current = 0;
  }, [front]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !scene) return;
    const { w, h } = scene.stage;
    const ratio = DETAIL / Math.max(w, h);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const still = calm || !front;
    const draw = () => (still ? paint(ctx, scene) : paint(ctx, scene, time.current));
    draw();
    if (!front || !playing) return;
    let last = performance.now();
    let request = requestAnimationFrame(function frame(now) {
      time.current = Math.min(seconds, time.current + Math.min(LONGEST, Math.max(0, now - last) / 1000));
      last = now;
      if (!still) draw();
      onPlayed(time.current / seconds);
      if (time.current < seconds) request = requestAnimationFrame(frame);
      else onEnded();
    });
    return () => cancelAnimationFrame(request);
  }, [scene, front, playing, calm, seconds, onPlayed, onEnded]);

  return <canvas ref={ref} role="img" aria-label={says} aria-hidden={!front} className="block size-full" />;
}
