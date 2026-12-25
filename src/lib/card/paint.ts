import type { ArtMap } from "./art";
import { canTrack, fontString } from "./typesetter";
import { drawGlobe } from "./globe";
import { drawLeader } from "./leader";
import { drawMark } from "./marks";
import { drawSeats } from "./seats";
import { drawWalk, stripKey } from "./walk";
import type { ArtLayer, Box, CardFrame, Edits, Fade, Layer, LayerEdit, Palette, ShapeLayer, Stage, StarsLayer, TextLayer } from "./types";

type Ctx = CanvasRenderingContext2D;

export interface Scene {
  stage: Stage;
  layers: Layer[];
  art: ArtMap;
  edits: Edits;
  frame: CardFrame | null;
  /** How long it plays, where that is not the usual length. */
  seconds?: number;
}

/** Length of an animated card, in seconds. */
export const DURATION = 6;
const ENTER = 0.7;

export const NO_EDIT: LayerEdit = { dx: 0, dy: 0, scale: 1 };

/** Where a layer ends up, before turning it by `angle` around the middle. */
export function editedBox(layer: Layer, edits: Edits): Box & { angle: number } {
  const { dx, dy, scale, rotate = 0 } = edits[layer.id] ?? NO_EDIT;
  const { x, y, w, h } = layer.box;
  return { x: x + dx + (w * (1 - scale)) / 2, y: y + dy + (h * (1 - scale)) / 2, w: w * scale, h: h * scale, angle: (layer.rotate ?? 0) + rotate };
}

/** Drawing order after the person sent layers back or brought them forward. The ground stays at the bottom. */
export function stacked(layers: Layer[], edits: Edits): Layer[] {
  const first = layers.findIndex((layer) => !layer.fixed);
  if (first < 0) return layers;
  const ground = layers.slice(0, first);
  const rest = layers.slice(first);
  const at = (depth: number) => rest.filter((layer) => {
    const own = edits[layer.id]?.depth ?? 0;
    return (layer.overFrame && own >= 0 ? 2 : own) === depth;
  });
  return [...ground, ...at(-1), ...at(0), ...at(1), ...at(2)];
}

/** Topmost movable layer under a point, in card units. */
export function layerAt(layers: Layer[], edits: Edits, x: number, y: number, slop = 0): Layer | null {
  for (const layer of stacked(layers, edits).reverse()) {
    if (layer.fixed || edits[layer.id]?.hidden) continue;
    const box = editedBox(layer, edits);
    const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2];
    const turn = (-box.angle * Math.PI) / 180;
    const px = Math.abs((x - cx) * Math.cos(turn) - (y - cy) * Math.sin(turn));
    const py = Math.abs((x - cx) * Math.sin(turn) + (y - cy) * Math.cos(turn));
    if (px <= box.w / 2 + slop && py <= box.h / 2 + slop) return layer;
  }
  return null;
}

const easeOut = (t: number) => 1 - (1 - t) ** 4;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Everything below, above, or only the layer being dragged, so a drag need not redraw the card. */
export interface Part {
  id: string;
  side: "under" | "alone" | "over";
}

/**
 * Draws one frame. `time` is null for the still card; the last animated
 * frame settles on exactly the same picture.
 */
export function paint(ctx: Ctx, scene: Scene, time: number | null = null, part?: Part): void {
  const { stage, layers, art, edits, frame, seconds = DURATION } = scene;
  const { w, h, palette } = stage;
  const unit = ctx.getTransform().a;
  if (!part || part.side === "under") {
    ctx.fillStyle = palette.ground;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  // Small sizes are scaled down in previews; hinted advances would drift from the measured ones.
  ctx.textRendering = "geometricPrecision";

  const order = stacked(layers, edits);
  const cut = part ? order.findIndex((layer) => layer.id === part.id) : -1;
  const moving = layers.filter((layer) => !layer.fixed).length;
  const stagger = Math.min(0.12, 1.8 / Math.max(1, moving));
  let turn = 0;
  /** The frame covers every layer before this one. */
  const above = order.at(-1)?.overFrame ? order.length - 1 : order.length;
  const drawBorder = () => {
    if (frame && (!part || (part.side === "under" && cut >= above) || (part.side === "over" && cut < above))) drawFrame(ctx, stage, frame);
  };

  order.forEach((layer, i) => {
    if (i === above) drawBorder();
    if (part && !(part.side === "alone" ? i === cut : part.side === "under" ? i < cut : i > cut)) return;
    const edit = edits[layer.id] ?? NO_EDIT;
    const start = layer.at ?? (layer.fixed ? 0 : 0.25 + turn++ * stagger);
    if (edit.hidden || (layer.until !== undefined && (time === null || time >= layer.until))) return;
    const shown = time === null || (layer.fixed && layer.at === undefined) ? 1 : easeOut(clamp01((time - start) / (layer.takes ?? ENTER)));
    if (shown === 0) return;

    ctx.save();
    const cx = layer.box.x + layer.box.w / 2;
    const cy = layer.box.y + layer.box.h / 2;
    ctx.translate(cx + edit.dx, cy + edit.dy);
    ctx.rotate((((layer.rotate ?? 0) + (edit.rotate ?? 0)) * Math.PI) / 180);
    ctx.scale(edit.scale, edit.scale);
    ctx.translate(-cx, -cy);

    const grows = layer.type === "shape" && layer.grows;
    ctx.globalAlpha = (grows ? 1 : shown) * (edit.opacity ?? 1);
    if (!grows) comeIn(ctx, layer, shown, w);
    if (layer.drift && time !== null) travel(ctx, layer.drift, time / seconds);

    if (layer.type === "art") {
      if (layer.through) ctx.globalAlpha *= 1 - (1 - layer.through.around) * lit(scene, layer.through.text, time);
      const image = art.get(layer.id);
      const played = time === null ? null : time / seconds;
      if (layer.melts && image) drawMelted(ctx, layer, image, palette, edit, played, unit);
      else drawArt(ctx, layer, image, palette, edit, played);
    } else if (layer.type === "leader") drawLeader(ctx, layer, time ?? 0);
    else if (layer.type === "globe") drawGlobe(ctx, layer, time);
    else if (layer.type === "seats") drawSeats(ctx, layer, time);
    else if (layer.type === "mark") drawMark(ctx, layer.mark, layer.box);
    else if (layer.type === "walk") drawWalk(ctx, layer, (layer.strip?.pictures ?? []).map((_, n) => art.get(stripKey(layer, n))), time ?? seconds);
    else {
      const inked = edit.color ? { ...layer, color: edit.color } : layer;
      if (inked.type === "text") {
        if (layers.some((other) => other.type === "art" && other.through?.text === inked.id)) drawThrough(ctx, scene, inked, time, unit);
        else drawText(ctx, inked, shown);
      } else if (inked.type === "stars") drawStars(ctx, inked);
      else drawShape(ctx, inked, grows ? shown : 1);
    }
    ctx.restore();
  });
  if (above === order.length) drawBorder();
}

function comeIn(ctx: Ctx, { box, enter }: Layer, shown: number, w: number) {
  if (enter === undefined) return ctx.translate(0, (1 - shown) * 46);
  if (enter === "left" || enter === "right") return ctx.translate((1 - shown) * w * (enter === "left" ? -0.6 : 0.6), 0);
  if (enter === "fade") return;
  const size = 1 - (1 - shown) * 0.45;
  const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2];
  ctx.translate(cx, cy);
  ctx.scale(size, size);
  ctx.translate(-cx, -cy);
}

const travel = (ctx: Ctx, { x = 0, y = 0 }: NonNullable<Layer["drift"]>, played: number) => ctx.translate(x * (played - 0.5), y * (played - 0.5));

/** How far the letters of a text have lit up against the pictures around them. */
function lit({ layers }: Scene, id: string, time: number | null): number {
  const text = layers.find((layer) => layer.id === id);
  return time === null || !text ? 1 : easeOut(clamp01((time - (text.at ?? 0)) / (text.takes ?? ENTER)));
}

/** A finished part of a card, kept from one frame to the next where drawing it takes long. */
interface Kept {
  sheet: HTMLCanvasElement;
  box: Box;
  /** What it was made of. Anything else asks for a new one. */
  of: unknown[];
}

/** Draws `area` on a sheet of its own. That lies on the card's grid of pixels, so at rest it looks exactly as if it were drawn in place. */
function keep(area: Box, unit: number, of: unknown[], draw: (inner: Ctx) => void): Kept {
  const [left, top] = [Math.floor(area.x * unit), Math.floor(area.y * unit)];
  const kept = document.createElement("canvas");
  kept.width = Math.ceil((area.x + area.w) * unit) - left;
  kept.height = Math.ceil((area.y + area.h) * unit) - top;
  const inner = kept.getContext("2d")!;
  inner.setTransform(unit, 0, 0, unit, -left, -top);
  inner.textRendering = "geometricPrecision";
  draw(inner);
  return { sheet: kept, box: { x: left / unit, y: top / unit, w: kept.width / unit, h: kept.height / unit }, of };
}

const pictures = new WeakMap<ArtLayer, Kept>();
const letters = new WeakMap<TextLayer, Kept>();
const fits = (kept: Kept | undefined, of: unknown[]) => kept?.of.every((one, i) => one === of[i]) && kept;

function lay(ctx: Ctx, { sheet: kept, box: { x, y, w, h } }: Kept) {
  ctx.imageSmoothingQuality = "low";
  ctx.drawImage(kept, x, y, w, h);
}

/** A picture whose fades are cut out of it, so that what lies behind it shows there. */
function drawMelted(ctx: Ctx, layer: ArtLayer, image: ImageBitmap, palette: Palette, edit: LayerEdit, played: number | null, unit: number) {
  const crop = edit.crop ?? layer.crop;
  const of = [image, crop, unit];
  let kept = fits(pictures.get(layer), of);
  if (!kept) pictures.set(layer, (kept = keep(layer.box, unit, of, (inner) => drawArt(inner, layer, image, palette, edit, null))));
  const nearer = drawingNear(layer, played);
  const { x, y, w, h } = layer.box;
  const [ax, ay] = [x + w * crop.x, y + h * crop.y];
  ctx.translate(ax, ay);
  ctx.scale(nearer, nearer);
  ctx.translate(-ax, -ay);
  lay(ctx, kept);
}

/** How much larger a picture of the ground still is, as it slowly settles back. */
const drawingNear = ({ fixed, enter }: ArtLayer, played: number | null) => (fixed && enter !== "zoom" && played !== null ? 1 + 0.07 * (1 - played) : 1);

let sheet: HTMLCanvasElement | undefined;

/** Draws on a clear sheet of the same size, then lays that over the card. Nothing outside `area` is kept, which saves most of the work. */
function aside(ctx: Ctx, area: Box, draw: (inner: Ctx) => void) {
  const { width, height } = ctx.canvas;
  const place = ctx.getTransform();
  const corners = [area.x, area.x + area.w].flatMap((x) => [area.y, area.y + area.h].map((y) => place.transformPoint({ x, y })));
  const span = (values: number[], end: number) => [Math.max(0, Math.floor(Math.min(...values)) - 1), Math.min(end, Math.ceil(Math.max(...values)) + 1)];
  const [left, right] = span(corners.map(({ x }) => x), width);
  const [top, bottom] = span(corners.map(({ y }) => y), height);
  const [w, h] = [right - left, bottom - top];
  if (w <= 0 || h <= 0) return;

  sheet ??= document.createElement("canvas");
  if (sheet.width !== width || sheet.height !== height) [sheet.width, sheet.height] = [width, height];
  const inner = sheet.getContext("2d")!;
  inner.save();
  inner.setTransform(1, 0, 0, 1, 0, 0);
  inner.clearRect(left, top, w, h);
  inner.beginPath();
  inner.rect(left, top, w, h);
  inner.clip();
  inner.setTransform(place);
  draw(inner);
  inner.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sheet, left, top, w, h, left, top, w, h);
  ctx.restore();
}

/** The letters' own colour stays under the pictures, so that they can be read where a picture is dark. */
const THROUGH = 0.86;

/** Draws the pictures again, this time only where the letters are. */
function drawThrough(ctx: Ctx, { stage, layers, art, edits, seconds = DURATION }: Scene, text: TextLayer, time: number | null, unit: number) {
  const seen = layers.filter((layer) => layer.type === "art" && layer.through?.text === text.id) as ArtLayer[];
  const ink = (inner: Ctx) => {
    drawText(inner, text);
    inner.globalCompositeOperation = "source-atop";
    for (const layer of seen) {
      const shown = time === null || layer.at === undefined ? 1 : easeOut(clamp01((time - layer.at) / (layer.takes ?? ENTER)));
      if (shown === 0) continue;
      inner.save();
      inner.globalAlpha = shown * THROUGH;
      comeIn(inner, layer, shown, stage.w);
      if (layer.drift && time !== null) travel(inner, layer.drift, time / seconds);
      drawArt(inner, layer, art.get(layer.id), stage.palette, edits[layer.id] ?? NO_EDIT, time === null ? null : time / seconds);
      inner.restore();
    }
    if (!text.edge) return;
    inner.globalCompositeOperation = "source-over";
    inner.lineWidth = text.edge;
    inner.lineJoin = "round";
    inner.strokeStyle = text.color;
    text.lines.forEach((line, i) => inner.strokeText(line.text, text.box.x + line.x, text.box.y + text.baseline + i * text.leading));
  };
  // Round letters and tails reach a little past the box.
  const { x, y, w, h } = text.box;
  const spare = text.size * 0.3;
  const area = { x: x - spare, y: y - spare, w: w + spare * 2, h: h + spare * 2 };
  // Many small pictures come to rest one by one, and from then on the letters stay as they are.
  const resting = seen.every((layer) => layer.enter === "zoom" && !layer.drift && (time === null || time >= (layer.at ?? 0) + (layer.takes ?? ENTER)));
  if (!resting) return aside(ctx, area, ink);
  let kept = fits(letters.get(text), [art, unit]);
  if (!kept) letters.set(text, (kept = keep(area, unit, [art, unit], ink)));
  lay(ctx, kept);
}

function drawFrame(ctx: Ctx, { w, h }: Stage, { width, radius, color }: CardFrame) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.roundRect(width, width, w - width * 2, h - width * 2, radius);
  ctx.fill("evenodd");
}

function castShadow(ctx: Ctx, draw: () => void) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 70 * Math.abs(ctx.getTransform().a);
  ctx.shadowOffsetY = 28 * Math.abs(ctx.getTransform().a);
  draw();
  ctx.restore();
}

/** `played` is the share of the card that has played, or null for the still. */
function drawArt(ctx: Ctx, layer: ArtLayer, image: ImageBitmap | undefined, palette: Palette, edit: LayerEdit, played: number | null) {
  const { x, y, w, h } = layer.box;
  if (layer.whole) {
    if (image) drawWhole(ctx, layer.box, image, layer.whole, edit.color);
    return;
  }
  const radius = layer.radius ?? 0;
  if (layer.shadow) {
    castShadow(ctx, () => {
      ctx.fillStyle = palette.ground;
      roundRect(ctx, layer.box, radius);
      ctx.fill();
    });
  }

  ctx.save();
  roundRect(ctx, layer.box, radius);
  ctx.clip();
  if (image) {
    const crop = edit.crop ?? layer.crop;
    const area = layer.scene ?? layer.box;
    const cover = Math.max(area.w / image.width, area.h / image.height) * crop.zoom * drawingNear(layer, played);
    const iw = image.width * cover;
    const ih = image.height * cover;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, area.x + (area.w - iw) * crop.x, area.y + (area.h - ih) * crop.y, iw, ih);
  } else {
    ctx.fillStyle = palette.shade;
    ctx.fillRect(x, y, w, h);
  }
  if (layer.dim) {
    ctx.fillStyle = rgba(palette.ground, layer.dim);
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
  if (layer.rim) {
    roundRect(ctx, { x: x + 1, y: y + 1, w: w - 2, h: h - 2 }, Math.max(0, radius - 1));
    ctx.strokeStyle = rgba(palette.ink, layer.rim);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (layer.melts) ctx.globalCompositeOperation = "destination-out";
  // Outside the clip and slightly oversized: a clipped fade leaves a hairline of art along its edge.
  for (const fade of layer.fades ?? []) drawFade(ctx, layer.box, fade, palette.ground);
}

function drawWhole(ctx: Ctx, { x, y, w, h }: Box, image: ImageBitmap, { align, ink }: NonNullable<ArtLayer["whole"]>, chosen?: string) {
  const ratio = Math.min(w / image.width, h / image.height);
  const [iw, ih] = [image.width * ratio, image.height * ratio];
  const left = x + (w - iw) * (align === "center" ? 0.5 : align === "right" ? 1 : 0);
  const color = chosen ?? ink;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(color ? silhouette(image, color) : image, left, y + (h - ih) / 2, iw, ih);
}

const silhouettes = new WeakMap<ImageBitmap, Map<string, HTMLCanvasElement>>();

/** The lettering's shape in one colour, for grounds its own colours would clash with. */
function silhouette(image: ImageBitmap, color: string): HTMLCanvasElement {
  let shapes = silhouettes.get(image);
  if (!shapes) silhouettes.set(image, (shapes = new Map()));
  let shape = shapes.get(color);
  if (!shape) {
    shape = document.createElement("canvas");
    shape.width = image.width;
    shape.height = image.height;
    const ctx = shape.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, shape.width, shape.height);
    shapes.set(color, shape);
  }
  return shape;
}

/** Smoothstep stops: a straight two-stop ramp shows a visible edge on OLED black. */
function drawFade(ctx: Ctx, { x, y, w, h }: Box, { edge, reach, solid = 0, into }: Fade, fallback: string) {
  const ground = into ?? fallback;
  const ends: Record<Fade["edge"], [number, number, number, number]> = {
    top: [x, y, x, y + h * reach],
    bottom: [x, y + h, x, y + h * (1 - reach)],
    left: [x, y, x + w * reach, y],
    right: [x + w, y, x + w * (1 - reach), y],
  };
  const gradient = ctx.createLinearGradient(...ends[edge]);
  gradient.addColorStop(0, rgba(ground, 1));
  const STEPS = 10;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    gradient.addColorStop(solid + (1 - solid) * t, rgba(ground, 1 - t * t * (3 - 2 * t)));
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
}

/** The number a text has reached on its way up, set so that it grows from the side it is aligned to. */
function counted(ctx: Ctx, { lines, counts }: TextLayer, shown: number): TextLayer["lines"] {
  if (!counts || shown === 1) return lines;
  const now = Math.round(counts.to * shown).toLocaleString("en");
  return lines.map(({ text, x }) => {
    const running = text.replace(/\d[\d,]*/, now);
    const slack = ctx.measureText(text).width - ctx.measureText(running).width;
    return { text: running, x: x + slack * (counts.from === "left" ? 0 : counts.from === "center" ? 0.5 : 1) };
  });
}

function drawText(ctx: Ctx, layer: TextLayer, shown = 1) {
  ctx.font = fontString(layer.face, layer.size);
  ctx.fillStyle = layer.color;
  ctx.globalAlpha *= layer.alpha ?? 1;
  if (layer.shadow) {
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = layer.size * 0.4 * Math.abs(ctx.getTransform().a);
  }
  ctx.textBaseline = "alphabetic";
  if (canTrack()) ctx.letterSpacing = `${layer.tracking * layer.size}px`;
  counted(ctx, layer, shown).forEach((line, i) => ctx.fillText(line.text, layer.box.x + line.x, layer.box.y + layer.baseline + i * layer.leading));
  if (layer.stamped) {
    const pad = layer.size * 0.42;
    const { x, y, w, h } = layer.box;
    ctx.strokeStyle = layer.color;
    ctx.lineWidth = layer.size * 0.09;
    roundRect(ctx, { x: x - pad, y: y - pad, w: w + pad * 2, h: h + pad * 2 }, pad * 0.6);
    ctx.stroke();
  }
}

function drawShape(ctx: Ctx, layer: ShapeLayer, grown: number) {
  const { x } = layer.box;
  let { y, w, h } = layer.box;
  if (layer.grows === "up") {
    y += h * (1 - grown);
    h *= grown;
  } else if (layer.grows === "right") {
    w *= grown;
  }
  const outline = () => {
    if (layer.notch) notchedPath(ctx, { x, y, w, h }, layer.radius ?? 0, layer.notch);
    else roundRect(ctx, { x, y, w, h }, Math.max(0, Math.min(layer.radius ?? 0, h / 2, w / 2)));
  };
  ctx.globalAlpha *= layer.alpha ?? 1;
  if (layer.stroke) {
    ctx.strokeStyle = layer.color;
    ctx.lineWidth = layer.stroke;
    if (layer.arc !== undefined) {
      ctx.lineCap = layer.cut ? "butt" : "round";
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, (Math.min(w, h) - layer.stroke) / 2, -Math.PI / 2, (layer.arc * (layer.grows === "round" ? grown : 1) * 2 - 0.5) * Math.PI);
    } else outline();
    ctx.stroke();
    return;
  }
  if (layer.veil) {
    const { from, to, start = 0, end = 0.85, slanted } = layer.veil;
    const gradient = slanted ? ctx.createLinearGradient(x, y, x + w, y + h) : ctx.createLinearGradient(0, y, 0, y + h);
    gradient.addColorStop(start, rgba(layer.color, from));
    gradient.addColorStop(end, rgba(layer.color, to));
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = layer.color;
  }
  const fill = () => {
    outline();
    ctx.fill();
  };
  if (layer.shadow) castShadow(ctx, fill);
  else fill();
  if (layer.slants) {
    outline();
    ctx.clip();
    ctx.fillStyle = layer.slants;
    for (let left = x - h; left < x + w; left += h * 1.7) {
      ctx.beginPath();
      ctx.moveTo(left, y + h);
      ctx.lineTo(left + h * 0.7, y);
      ctx.lineTo(left + h * 1.55, y);
      ctx.lineTo(left + h * 0.85, y + h);
      ctx.fill();
    }
  }
}

function drawStars(ctx: Ctx, { box, rating, color, outlined }: StarsLayer) {
  const size = box.h;
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  const place = (i: number) => starPath(ctx, box.x + size / 2 + i * size * 1.12, box.y + size / 2, size / 2);
  ctx.fillStyle = color;
  for (let i = 0; i < full; i++) {
    place(i);
    ctx.fill();
  }
  if (!outlined) {
    if (half) halfMark(ctx, box.x + full * size * 1.12, box.y, size, color);
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.05;
  for (let i = full; i < 5; i++) {
    place(i);
    ctx.stroke();
    if (i > full || !half) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x + i * size * 1.12, box.y - size * 0.1, size / 2, size * 1.2);
    ctx.clip();
    place(i);
    ctx.fill();
    ctx.restore();
  }
}

function starPath(ctx: Ctx, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const reach = i % 2 ? r * 0.42 : r;
    ctx.lineTo(cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach + r * 0.06);
  }
  ctx.closePath();
}

/** Set in the system face whatever the card's voice: not every display face has a ½. */
function halfMark(ctx: Ctx, x: number, y: number, size: number, color: string) {
  ctx.fillStyle = color;
  ctx.font = `700 ${size * 0.92}px -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("½", x, y + size * 0.86);
}

function roundRect(ctx: Ctx, { x, y, w, h }: Box, radius: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
}

function notchedPath(ctx: Ctx, { x, y, w, h }: Box, radius: number, notch: { y: number; r: number }) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.lineTo(x + w, y + notch.y - notch.r);
  ctx.arc(x + w, y + notch.y, notch.r, -Math.PI / 2, Math.PI / 2, true);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.lineTo(x, y + notch.y + notch.r);
  ctx.arc(x, y + notch.y, notch.r, Math.PI / 2, -Math.PI / 2, true);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}
