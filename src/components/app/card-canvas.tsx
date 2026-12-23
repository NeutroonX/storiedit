"use client";

import { useEffect, useRef, type Ref } from "react";
import { cn } from "cn";
import { DURATION, paint, type Scene } from "@/lib/card/paint";

interface Props {
  scene: Scene | null;
  /** Empty when nearby text already names the card. */
  label: string;
  playing?: boolean;
  onEnded?: () => void;
  /** Longest side of the backing store, in pixels. */
  resolution?: number;
  className?: string;
  ref?: Ref<HTMLCanvasElement>;
}

export function CardCanvas({ scene, label, playing = false, onEnded, resolution = 1920, className, ref }: Props) {
  const own = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = own.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !scene) return;

    const { w, h } = scene.stage;
    const ratio = Math.min(1, resolution / Math.max(w, h));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!playing) {
      paint(ctx, scene);
      return;
    }

    const began = performance.now();
    let request = requestAnimationFrame(function frame(now) {
      const time = (now - began) / 1000;
      if (time >= DURATION) {
        paint(ctx, scene);
        onEnded?.();
        return;
      }
      paint(ctx, scene, Math.max(0, time));
      request = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(request);
  }, [scene, playing, onEnded, resolution]);

  return (
    <canvas
      ref={(node) => {
        own.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className={cn("block h-auto w-full", className)}
    />
  );
}
