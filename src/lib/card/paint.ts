import type { ArtMap } from "./art";
import { canTrack, fontString } from "./typesetter";
import type { ArtLayer, Box, CardFrame, Edits, Fade, Layer, LayerEdit, Palette, ShapeLayer, Stage, StarsLayer, TextLayer } from "./types";

type Ctx = CanvasRenderingContext2D;

export interface Scene {
  stage: Stage;
  layers: Layer[];
  art: ArtMap;
  edits: Edits;
  frame: CardFrame | null;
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
export function paint(ctx: Ctx, { stage, layers, art, edits, frame }: Scene, time: number | null = null, part?: Part): void {
  const { w, h, palette } = stage;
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
    const start = layer.fixed ? 0 : 0.25 + turn++ * stagger;
    if (edit.hidden) return;
    const shown = time === null || layer.fixed ? 1 : easeOut(clamp01((time - start) / ENTER));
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
    if (!grows) ctx.translate(0, (1 - shown) * 46);

    if (layer.type === "art") drawArt(ctx, layer, art.get(layer.id), palette, edit, time);
    else {
      const inked = edit.color ? { ...layer, color: edit.color } : layer;
      if (inked.type === "text") drawText(ctx, inked);
      else if (inked.type === "stars") drawStars(ctx, inked);
      else drawShape(ctx, inked, grows ? shown : 1);
    }
    ctx.restore();
  });
  if (above === order.length) drawBorder();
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

function drawArt(ctx: Ctx, layer: ArtLayer, image: ImageBitmap | undefined, palette: Palette, edit: LayerEdit, time: number | null) {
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
    const drift = layer.fixed && time !== null ? 1 + 0.07 * (1 - time / DURATION) : 1;
    const cover = Math.max(area.w / image.width, area.h / image.height) * crop.zoom * drift;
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

function drawText(ctx: Ctx, layer: TextLayer) {
  ctx.font = fontString(layer.face, layer.size);
  ctx.fillStyle = layer.color;
  ctx.globalAlpha *= layer.alpha ?? 1;
  if (layer.shadow) {
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = layer.size * 0.4 * Math.abs(ctx.getTransform().a);
  }
  ctx.textBaseline = "alphabetic";
  if (canTrack()) ctx.letterSpacing = `${layer.tracking * layer.size}px`;
  layer.lines.forEach((line, i) => ctx.fillText(line.text, layer.box.x + line.x, layer.box.y + layer.baseline + i * layer.leading));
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
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, (Math.min(w, h) - layer.stroke) / 2, -Math.PI / 2, (layer.arc * 2 - 0.5) * Math.PI);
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
