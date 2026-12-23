import type { Grade } from "@/lib/engine/grade";
import { fromHex, oklchToRgb, rgbToOklch, toHex } from "../color";
import { balance, fitHeadline } from "../text";
import { canTrack, fontString, typesetter } from "../typesetter";
import { faceOf, type VoiceId } from "../voices";

export type Ctx = CanvasRenderingContext2D;

export interface Pen {
  ctx: Ctx;
  color: string;
  /** Steady from one drawing to the next, so a preview and its export agree. */
  random: () => number;
}

export interface CoverPen extends Pen {
  title: string;
  credit: string;
  /** The film's picture, developed as asked, or null where there is none. */
  picture: (look?: Partial<Grade>) => Promise<ImageBitmap | null>;
}

/** The same hue at another lightness, and if asked with other strength or turned hue. */
export function tone(color: string, l: number, strength = 1, turn = 0): string {
  const { c, h } = rgbToOklch(fromHex(color));
  return toHex(oklchToRgb({ l, c: c * strength, h: (h + turn + 360) % 360 }));
}

export const clear = (color: string, alpha: number) => `rgb(${fromHex(color).join(" ")} / ${alpha})`;

export function randomFrom(text: string): () => number {
  let state = 2166136261;
  for (const char of text) state = Math.imul(state ^ char.codePointAt(0)!, 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

type Stops = [at: number, color: string][];

function stopped(gradient: CanvasGradient, stops: Stops) {
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}
export const down = (ctx: Ctx, from: number, to: number, stops: Stops) => stopped(ctx.createLinearGradient(0, from, 0, to), stops);
export const across = (ctx: Ctx, from: number, to: number, stops: Stops) => stopped(ctx.createLinearGradient(from, 0, to, 0), stops);
export const around = (ctx: Ctx, x: number, y: number, from: number, to: number, stops: Stops) => stopped(ctx.createRadialGradient(x, y, from, x, y, to), stops);

export function fill(ctx: Ctx, style: string | CanvasGradient, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = style;
  ctx.fillRect(x, y, w, h);
}

export function disc(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

export function shape(ctx: Ctx, points: [number, number][]) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
}

/** Fills an area with a picture, favouring its upper part, where faces are. */
export function lay(ctx: Ctx, picture: ImageBitmap, x: number, y: number, w: number, h: number, focus = 0.35) {
  const ratio = Math.max(w / picture.width, h / picture.height);
  const [sw, sh] = [w / ratio, h / ratio];
  ctx.drawImage(picture, (picture.width - sw) / 2, (picture.height - sh) * focus, sw, sh, x, y, w, h);
}

interface Lettering {
  voice: VoiceId;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  align?: "left" | "center" | "right";
  /** Which end of the area the words sit against. */
  sit?: "top" | "middle" | "bottom";
  lines?: number;
  size?: number;
  lower?: boolean;
  outline?: number;
}

/** Sets words as large as an area allows. Returns the top and the foot of what was set. */
export function letter(ctx: Ctx, words: string, { voice, x, y, w, h, color, align = "left", sit = "top", lines: most = 4, size: largest = 400, lower, outline }: Lettering): { top: number; foot: number } {
  const type = typesetter();
  const face = faceOf(voice);
  const { leading = 1, tracking = 0 } = face;
  const text = lower ? words.toLocaleLowerCase() : face.caps ? words.toLocaleUpperCase() : words;
  const { lines, size } = fitHeadline(type, text, face, { w, h }, { maxLines: most, maxSize: largest, leading, tracking });
  const cap = type.cap(face) * size;
  const tall = cap + (lines.length - 1) * leading * size;
  const top = sit === "bottom" ? y + h - tall : sit === "middle" ? y + (h - tall) / 2 : y;
  ctx.font = fontString(face, size);
  if (canTrack()) ctx.letterSpacing = `${tracking * size}px`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  lines.forEach((line, i) => {
    const slack = w - type.width(line, face, size, tracking);
    const left = x + (align === "center" ? slack / 2 : align === "right" ? slack : 0);
    const base = top + cap + i * leading * size;
    if (outline) {
      ctx.strokeStyle = color;
      ctx.lineWidth = outline;
      ctx.lineJoin = "round";
      ctx.strokeText(line, left, base);
    } else {
      ctx.fillStyle = color;
      ctx.fillText(line, left, base);
    }
  });
  return { top, foot: top + tall };
}

/** Sets words as a solid block, each line as wide as the area. Returns the foot of the block. */
export function stackLetters(ctx: Ctx, words: string, voice: VoiceId, { x, y, w, h }: { x: number; y: number; w: number; h: number }): number {
  const type = typesetter();
  const face = faceOf(voice);
  const cap = type.cap(face);
  const GAP = 0.13;
  const text = (face.caps ? words.toLocaleUpperCase() : words).split(/\s+/).filter(Boolean);
  const widths = text.map((word) => type.width(word, face, 1));
  let best = { covered: 0, scale: 1, sizes: [] as number[], lines: [] as string[] };
  for (let count = 1; count <= Math.min(7, text.length); count++) {
    const breaks = balance(widths, type.width(" ", face, 1), count);
    const lines = breaks.map((start, i) => text.slice(start, breaks[i + 1] ?? text.length).join(" "));
    const sizes = lines.map((line) => w / type.width(line, face, 1));
    const tall = sizes.reduce((sum, size) => sum + size * cap * (1 + GAP), 0);
    const scale = Math.min(1, h / tall);
    if (tall * scale * scale > best.covered) best = { covered: tall * scale * scale, scale, sizes, lines };
  }
  const tall = best.sizes.reduce((sum, size) => sum + size * best.scale * cap * (1 + GAP), 0);
  let base = y + (h - tall) / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  if (canTrack()) ctx.letterSpacing = "0px";
  best.lines.forEach((line, i) => {
    const size = best.sizes[i] * best.scale;
    base += size * cap;
    ctx.font = fontString(face, size);
    ctx.fillText(line, x + w / 2, base);
    base += size * cap * GAP;
  });
  return base;
}

/** Breaks up the steps that smooth gradients show on dark screens. Black stays black. */
export function grain({ ctx, random }: Pen, strength: number, w: number, h: number) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 160;
  const own = tile.getContext("2d")!;
  const noise = own.createImageData(160, 160);
  for (let i = 0; i < noise.data.length; i += 4) {
    noise.data.fill(random() * 255, i, i + 3);
    noise.data[i + 3] = 255;
  }
  own.putImageData(noise, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = strength;
  ctx.fillStyle = ctx.createPattern(tile, "repeat")!;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
