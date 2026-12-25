"use client";

import { useEffect, useRef } from "react";
import { cn } from "cn";
import { NEUTRAL_TINT } from "@/lib/card/color";
import { tone } from "@/lib/card/made/pen";
import { isLocal, proxied } from "@/lib/card/source";
import { drawWalk, lineUp } from "@/lib/card/walk";

/** Seconds between two looks at the room's colour, which follows the film in view. */
const GLANCE = 0.25;

interface Props {
  figures: string;
  posters: string[];
  /** Share of the height that the strip of film takes. */
  strip?: number;
  /** Room at both sides of the figures, in pixels. */
  pad?: number;
  /** Its size. The drawing fills it. */
  className?: string;
}

/** A number on legs that walks along a strip of posters for as long as it is in view. */
export function Walking({ figures, posters, strip = 0.36, pad = 20, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Posters arrive one after another, and the walk goes on while they do.
  const began = useRef<number | null>(null);
  const wall = posters.filter((src) => !isLocal(src)).join("\n");

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const images = wall ? wall.split("\n").map((src) => Object.assign(new Image(), { src: proxied(src, 240) })) : [];
    let [request, looked, tint] = [0, -Infinity, NEUTRAL_TINT];

    const draw = (now: number) => {
      began.current ??= now;
      const time = calm.matches ? 60 : (now - began.current) / 1000;
      const [w, h] = [canvas.clientWidth, canvas.clientHeight];
      // Out of the layout, as while its page is leaving, there is nothing to draw on.
      if (!w || !h) {
        request = 0;
        return;
      }
      const ratio = Math.min(3, devicePixelRatio);
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
      }
      if (now - looked > GLANCE * 1000) {
        looked = now;
        const found = getComputedStyle(canvas).getPropertyValue("--tint").trim();
        tint = /^#[\da-f]{6}$/i.test(found) ? found : NEUTRAL_TINT;
      }
      const film = Math.round(h * strip);
      const { size, spots } = lineUp(figures, { w: w - pad * 2, h: h - film - 2 });
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      drawWalk(ctx, {
        type: "walk", id: "walk", label: "", box: { x: 0, y: 0, w, h }, figures, size, spots: spots.map((x) => x + pad),
        ink: "#ffffff", far: tone(tint, 0.55, 0.12), boots: tint, sole: "#ffffff", enters: 0.2, from: w,
        strip: { h: film, pictures: [], color: tone(tint, 0.25, 0.5), hole: "#000000" },
      }, images.map((image) => (image.complete && image.naturalWidth ? image : undefined)), time);
      request = calm.matches ? 0 : requestAnimationFrame(draw);
    };
    const start = () => {
      if (!request) request = requestAnimationFrame(draw);
    };
    const stop = () => {
      cancelAnimationFrame(request);
      request = 0;
    };

    const seen = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()));
    seen.observe(canvas);
    // Nothing moves on its own for readers who asked for that, so what changes has to be drawn again.
    const resized = new ResizeObserver(start);
    resized.observe(canvas);
    for (const image of images) image.addEventListener("load", start);
    return () => {
      stop();
      seen.disconnect();
      resized.disconnect();
    };
  }, [figures, wall, strip, pad]);

  return <canvas ref={ref} aria-hidden className={cn("block w-full", className)} />;
}
