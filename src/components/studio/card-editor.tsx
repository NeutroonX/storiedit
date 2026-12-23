"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, RotateCw } from "lucide-react";
import { CardCanvas } from "@/components/app/card-canvas";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/use-t";
import { editedBox, layerAt, NO_EDIT, paint, type Scene } from "@/lib/card/paint";
import type { Layer, LayerEdit } from "@/lib/card/types";
import { useStudio } from "@/lib/store/studio";

interface Props {
  scene: Scene | null;
  label: string;
  /** What to say about pictures that are not on the card yet. */
  arriving: "loading" | "missing" | null;
  onRetry: () => void;
  selected: Layer | null;
  onSelect: (id: string | null) => void;
  playing: boolean;
  onEnded: () => void;
}

interface Point {
  x: number;
  y: number;
}

interface Grip {
  at: Point;
  /** Distance and direction between two fingers, or from the layer's middle to the handle. */
  reach: number;
  angle: number;
}

interface Gesture {
  mode: "move" | "size" | "turn";
  layer: Layer;
  /** The edit when the layer was lifted off the card, when the fingers last changed, and now. */
  lifted: LayerEdit;
  from: LayerEdit;
  live: LayerEdit;
  grip: Grip;
  /** The layer is on its own canvas only once it has moved, so a tap costs nothing. */
  up: boolean;
}

const SNAP = 12;
const SNAP_ANGLE = 3;
const SLACK = 4;
const NUDGE = 4;
const SHADOW_ROOM = 90;
const clampScale = (scale: number) => Math.min(6, Math.max(0.15, scale));
const degrees = (radians: number) => (radians * 180) / Math.PI;
const between = (a: Point, b: Point): Grip => ({ at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, reach: Math.hypot(b.x - a.x, b.y - a.y) || 1, angle: degrees(Math.atan2(b.y - a.y, b.x - a.x)) });

/** Sharp on this screen without painting more pixels than it can show. */
function useBacking(frame: React.RefObject<HTMLDivElement | null>, ready: boolean): number {
  const [longest, setLongest] = useState(0);
  useEffect(() => {
    if (!ready || !frame.current) return;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      const pixels = Math.max(contentRect.width, contentRect.height) * Math.min(devicePixelRatio, 2);
      // In steps, so that a panel sliding open does not repaint the card at every width.
      setLongest(Math.min(1920, Math.ceil(pixels / 160) * 160));
    });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [frame, ready]);
  return longest;
}

/**
 * The card itself: press a layer to select it, drag to move it, use two fingers or its handles
 * to resize and turn it. While a layer moves, it sits on a canvas of its own that only slides
 * over the rest, and the card is painted again once, on release.
 */
export function CardEditor({ scene, label, arriving, onRetry, selected, onSelect, playing, onEnded }: Props) {
  const t = useT();
  const frame = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLCanvasElement>(null);
  const alone = useRef<HTMLCanvasElement>(null);
  const over = useRef<HTMLCanvasElement>(null);
  const outline = useRef<HTMLSpanElement>(null);
  const guideX = useRef<HTMLSpanElement>(null);
  const guideY = useRef<HTMLSpanElement>(null);
  const fingers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const editLayer = useStudio((state) => state.editLayer);
  const longest = useBacking(frame, scene !== null);

  // The card has been painted with the layer in its new place, so the moving canvases can go.
  useEffect(() => {
    if (gesture.current?.up) return;
    if (alone.current) alone.current.hidden = true;
    if (over.current) over.current.hidden = true;
  }, [scene]);

  if (!scene) {
    return (
      <div aria-busy className="relative mx-auto aspect-9/16 min-h-0 w-auto flex-1 rounded-3xl bg-surface">
        <Arriving state={arriving} onRetry={onRetry} />
      </div>
    );
  }
  const { stage, edits, layers } = scene;

  const pointOf = (event: React.PointerEvent): Point => {
    const rect = frame.current!.getBoundingClientRect();
    return { x: ((event.clientX - rect.left) / rect.width) * stage.w, y: ((event.clientY - rect.top) / rect.height) * stage.h };
  };
  const middleOf = ({ box }: Layer, edit: LayerEdit): Point => ({ x: box.x + box.w / 2 + edit.dx, y: box.y + box.h / 2 + edit.dy });

  const gripOf = (mode: Gesture["mode"], layer: Layer, edit: LayerEdit): Grip => {
    const [first, second] = [...fingers.current.values()];
    if (mode !== "move") return { ...between(middleOf(layer, edit), first), at: first };
    return second ? between(first, second) : { at: first, reach: 1, angle: 0 };
  };

  const begin = (mode: Gesture["mode"], layer: Layer) => {
    const edit = edits[layer.id] ?? NO_EDIT;
    gesture.current = { mode, layer, lifted: edit, from: edit, live: edit, grip: gripOf(mode, layer, edit), up: false };
  };
  /** Fingers joined or left: carry on from here without a jump. */
  const regrip = (active: Gesture) => {
    active.from = active.live;
    active.grip = gripOf(active.mode, active.layer, active.live);
  };

  const lift = ({ layer, lifted }: Gesture) => {
    const [under, own, top] = [base.current!, alone.current!, over.current!];
    const ratio = under.width / stage.w;
    paint(under.getContext("2d")!, scene, null, { id: layer.id, side: "under" });

    const middle = middleOf(layer, lifted);
    const half = (Math.hypot(layer.box.w, layer.box.h) * lifted.scale) / 2 + SHADOW_ROOM;
    own.width = own.height = Math.round(half * 2 * ratio);
    const ctx = own.getContext("2d")!;
    ctx.setTransform(ratio, 0, 0, ratio, (half - middle.x) * ratio, (half - middle.y) * ratio);
    paint(ctx, scene, null, { id: layer.id, side: "alone" });
    Object.assign(own.style, { width: percent(half * 2, stage.w), left: percent(middle.x - half, stage.w), top: percent(middle.y - half, stage.h) });

    top.width = under.width;
    top.height = under.height;
    const topCtx = top.getContext("2d")!;
    topCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint(topCtx, scene, null, { id: layer.id, side: "over" });
    own.hidden = top.hidden = false;
  };

  const show = ({ layer, lifted, live }: Gesture) => {
    const ratio = frame.current!.clientWidth / stage.w;
    const turn = (live.rotate ?? 0) - (lifted.rotate ?? 0);
    alone.current!.style.transform = `translate(${(live.dx - lifted.dx) * ratio}px, ${(live.dy - lifted.dy) * ratio}px) rotate(${turn}deg) scale(${live.scale / lifted.scale})`;
    if (outline.current) Object.assign(outline.current.style, outlineOf(layer, live));
  };

  const outlineOf = (layer: Layer, edit: LayerEdit) => {
    const box = editedBox(layer, { [layer.id]: edit });
    return { left: percent(box.x, stage.w), top: percent(box.y, stage.h), width: percent(box.w, stage.w), height: percent(box.h, stage.h), transform: `rotate(${box.angle}deg)` };
  };

  const press = (event: React.PointerEvent) => {
    if (playing || event.button !== 0) return;
    fingers.current.set(event.pointerId, pointOf(event));
    frame.current!.setPointerCapture(event.pointerId);
    if (gesture.current) return regrip(gesture.current);
    const { x, y } = pointOf(event);
    const layer = layerAt(layers, edits, x, y, 10);
    onSelect(layer?.id ?? null);
    if (layer) begin("move", layer);
  };

  const pressHandle = (mode: "size" | "turn", event: React.PointerEvent) => {
    if (!selected) return;
    event.stopPropagation();
    fingers.current.set(event.pointerId, pointOf(event));
    frame.current!.setPointerCapture(event.pointerId);
    begin(mode, selected);
  };

  const drag = (event: React.PointerEvent) => {
    const active = gesture.current;
    if (!active || !fingers.current.has(event.pointerId)) return;
    fingers.current.set(event.pointerId, pointOf(event));
    const { mode, layer, from, grip } = active;
    const now = gripOf(mode, layer, from);
    if (!active.up) {
      if (Math.hypot(now.at.x - grip.at.x, now.at.y - grip.at.y) < SLACK && Math.abs(now.reach / grip.reach - 1) < 0.01) return;
      lift(active);
      active.up = true;
    }

    const live = { ...from };
    let [onX, onY] = [false, false];
    if (mode !== "turn") live.scale = clampScale((from.scale * now.reach) / grip.reach);
    if (mode !== "size") {
      const own = layer.rotate ?? 0;
      const angle = own + (from.rotate ?? 0) + now.angle - grip.angle;
      const straight = Math.round(angle / 45) * 45;
      live.rotate = (Math.abs(angle - straight) < SNAP_ANGLE && now.angle !== grip.angle ? straight : angle) - own;
    }
    if (mode === "move") {
      live.dx = from.dx + now.at.x - grip.at.x;
      live.dy = from.dy + now.at.y - grip.at.y;
      const middle = middleOf(layer, live);
      onX = Math.abs(middle.x - stage.w / 2) < SNAP;
      onY = Math.abs(middle.y - stage.h / 2) < SNAP;
      if (onX) live.dx += stage.w / 2 - middle.x;
      if (onY) live.dy += stage.h / 2 - middle.y;
    }
    guideX.current!.hidden = !onX;
    guideY.current!.hidden = !onY;
    active.live = live;
    show(active);
  };

  const release = (event: React.PointerEvent) => {
    fingers.current.delete(event.pointerId);
    const active = gesture.current;
    if (!active) return;
    if (fingers.current.size) return regrip(active);
    gesture.current = null;
    guideX.current!.hidden = guideY.current!.hidden = true;
    if (active.up) editLayer(active.layer.id, active.live);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") return onSelect(null);
    if (!selected) return;
    const { dx, dy, scale } = edits[selected.id] ?? NO_EDIT;
    const step = event.shiftKey ? NUDGE * 10 : NUDGE;
    const change: Partial<LayerEdit> | undefined = {
      ArrowLeft: { dx: dx - step },
      ArrowRight: { dx: dx + step },
      ArrowUp: { dy: dy - step },
      ArrowDown: { dy: dy + step },
      "+": { scale: clampScale(scale + 0.05) },
      "=": { scale: clampScale(scale + 0.05) },
      "-": { scale: clampScale(scale - 0.05) },
      Delete: { hidden: true },
      Backspace: { hidden: true },
    }[event.key];
    if (!change) return;
    event.preventDefault();
    editLayer(selected.id, change, "keys");
    if ("hidden" in change) onSelect(null);
  };

  const handle = "pointer-events-auto absolute flex size-11 items-center justify-center";
  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center [container-type:size]">
      <div
        ref={frame}
        role="application"
        aria-label={t("{card}. Press a layer to select it, then use the arrow keys to move it and plus or minus to resize it.", { card: label })}
        tabIndex={0}
        onPointerDown={press}
        onPointerMove={drag}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={onKeyDown}
        className="relative touch-none rounded-3xl select-none"
        style={{ aspectRatio: `${stage.w} / ${stage.h}`, width: `min(100cqw, ${(100 * stage.w) / stage.h}cqh)` }}
      >
        <div className="absolute inset-0 overflow-hidden rounded-3xl shadow-2xl">
          {longest > 0 && <CardCanvas ref={base} scene={scene} label={label} playing={playing} onEnded={onEnded} resolution={longest} />}
          <canvas ref={alone} aria-hidden hidden className="absolute will-change-transform" />
          <canvas ref={over} aria-hidden hidden className="absolute inset-0 size-full" />
          <span ref={guideX} aria-hidden hidden className="absolute inset-y-0 left-1/2 w-px bg-white mix-blend-difference" />
          <span ref={guideY} aria-hidden hidden className="absolute inset-x-0 top-1/2 h-px bg-white mix-blend-difference" />
        </div>
        {selected && !playing && !edits[selected.id]?.hidden && (
          <span ref={outline} aria-hidden className="pointer-events-none absolute rounded-md outline-2 outline-offset-4 outline-white" style={outlineOf(selected, edits[selected.id] ?? NO_EDIT)}>
            <span onPointerDown={(event) => pressHandle("size", event)} className={`${handle} -right-7 -bottom-7 cursor-nwse-resize`}>
              <span className="size-5 rounded-full border-2 border-black bg-white" />
            </span>
            <span onPointerDown={(event) => pressHandle("turn", event)} className={`${handle} -top-7 -right-7 cursor-grab`}>
              <span className="flex size-6 items-center justify-center rounded-full bg-white text-black"><RotateCw className="size-3.5" strokeWidth={2.5} /></span>
            </span>
          </span>
        )}
      </div>
      <Arriving state={arriving} onRetry={onRetry} />
    </div>
  );
}

/** Says when a picture is slow, or did not come at all. */
function Arriving({ state, onRetry }: { state: Props["arriving"]; onRetry: () => void }) {
  const t = useT();
  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center">
      {state === "loading" && (
        // Most pictures arrive before this fades in.
        <span className="arriving flex items-center gap-2 rounded-full border bg-black px-4 py-2.5 text-sm font-medium"><Loader2 aria-hidden className="size-4 animate-spin" />{t("Loading artwork")}</span>
      )}
      {state === "missing" && (
        <span className="pointer-events-auto flex items-center gap-3 rounded-full border bg-black py-1 pr-1 pl-4 text-sm font-medium">
          {t("Some artwork did not load.")}
          <Button className="h-9 px-4 text-sm" onClick={onRetry}>{t("Try again")}</Button>
        </span>
      )}
    </div>
  );
}

const percent = (value: number, of: number) => `${(value / of) * 100}%`;
