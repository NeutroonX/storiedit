import { FIGURES, figurePath } from "./figures";
import type { WalkLayer } from "./types";

/** The pictures on a strip of film share a layer. */
export const stripKey = ({ id }: WalkLayer, i: number) => `${id}/${i}`;

type Ctx = CanvasRenderingContext2D;
type Spot = [x: number, y: number];
type Picture = ImageBitmap | HTMLImageElement | undefined;

/** Measures of a walker, as shares of its size. */
const WEIGHT = 0.12;
const TALL = 1.35;
const LEG = 0.92;
const PITCH = 0.94;
/** From the ground to the top of the figure. */
export const STANDS = TALL + WEIGHT / 2 + LEG * 1.12;

/** Measures of a step, as shares of the leg, in degrees, or as shares of the time from one step of a foot to its next. */
const STRIDE = 1.32;
const ANKLE = 0.13;
const HEEL = 0.13;
const TOE = 0.3;
const LIFT = 0.18;
const STRIKE = 22;
const PUSH = 40;
/** A foot is on the ground for this share, lands on its heel until `FLAT`, and lifts its heel from `ROLL` on. */
const DOWN = 0.62;
const FLAT = 0.1;
const ROLL = 0.36;

/** Steps of one foot in a second. */
const CADENCE = 1.4;
/** Seconds over which they slow down at their place. */
const BRAKE = 1.1;

const RAD = Math.PI / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const wrap = (t: number, by: number) => ((t % by) + by) % by;

/** Sets figures side by side in an area, as large as it allows, with their feet on its lower edge. */
export function lineUp(figures: string, { w, h }: { w: number; h: number }, align: "left" | "center" = "center"): Pick<WalkLayer, "figures" | "size" | "spots"> & { wide: number } {
  const size = Math.min(w / (figures.length * PITCH), h / STANDS);
  const wide = figures.length * PITCH * size;
  const left = align === "center" ? (w - wide) / 2 : 0;
  return { figures, size, wide, spots: [...figures].map((_, i) => left + (i + 0.5) * PITCH * size) };
}

function turn([x, y]: Spot, [cx, cy]: Spot, degrees: number): Spot {
  const [cos, sin] = [Math.cos(degrees * RAD), Math.sin(degrees * RAD)];
  return [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
}

/** Where the ankle is, seen from the ground under the hip, and by how much the foot is turned. `go` is 1 at full pace and 0 for standing, with this foot `rest` ahead. */
function foot(phase: number, leg: number, go: number, rest: number): { at: Spot; turned: number } {
  const stride = STRIDE * leg * go;
  const planted = (p: number) => {
    const x = stride * (DOWN / 2 - p) + rest * leg * (1 - go);
    const flat: Spot = [x, -ANKLE * leg];
    if (p < FLAT) {
      const turned = -STRIKE * go * (1 - ease(p / FLAT));
      return { at: turn(flat, [x - HEEL * leg, 0], turned), turned };
    }
    const turned = p > ROLL ? PUSH * go * ease((p - ROLL) / (DOWN - ROLL)) : 0;
    return { at: turn(flat, [x + TOE * leg, 0], turned), turned };
  };
  const p = wrap(phase, 1);
  if (p < DOWN) return planted(p);
  const [from, to] = [planted(DOWN), planted(0)];
  const q = (p - DOWN) / (1 - DOWN);
  const lift = LIFT * leg * go * Math.sin(Math.PI * q) ** 1.2 * (1 - 0.35 * q);
  return {
    at: [mix(from.at[0], to.at[0], mix(q, ease(q), 0.75)), mix(from.at[1], to.at[1], ease(q)) - lift],
    turned: q < 0.3 ? from.turned * (1 + 0.4 * q) : mix(from.turned * 1.12, to.turned, ease((q - 0.3) / 0.7)),
  };
}

/** The knee between two points, bent forwards. */
function knee([hx, hy]: Spot, [ax, ay]: Spot, leg: number): Spot {
  const reach = Math.min(leg * 0.9995, Math.max(1, Math.hypot(ax - hx, ay - hy)));
  const angle = Math.atan2(ay - hy, ax - hx) - Math.acos(reach / leg);
  return [hx + (Math.cos(angle) * leg) / 2, hy + (Math.sin(angle) * leg) / 2];
}

/** A boot around its ankle. */
function boot(ctx: Ctx, leg: number, color: string, sole: string) {
  const under = ANKLE * leg;
  const seam = under - 0.03 * leg;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-0.13 * leg, seam);
  ctx.lineTo(-0.125 * leg, -0.055 * leg);
  ctx.quadraticCurveTo(-0.02 * leg, -0.095 * leg, 0.075 * leg, -0.055 * leg);
  ctx.quadraticCurveTo(0.12 * leg, 0.02 * leg, 0.22 * leg, 0.028 * leg);
  ctx.quadraticCurveTo(0.31 * leg, 0.04 * leg, 0.315 * leg, seam);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = sole;
  ctx.beginPath();
  ctx.roundRect(-0.14 * leg, under - 0.036 * leg, 0.465 * leg, 0.036 * leg, 0.018 * leg);
  ctx.fill();
}

/** Speed on the ground, in card units a second. */
const paceOf = (size: number) => CADENCE * STRIDE * LEG * size;

/** How far they still are from their place, how far the ground has rolled under them, and how briskly they go. */
function journey({ size, enters, from = 0, stands }: WalkLayer, time: number): { away: number; rolled: number; go: number; walked: number } {
  const pace = paceOf(size);
  if (enters === undefined) return { away: 0, rolled: stands ? 0 : pace * time, go: stands ? 0 : 1, walked: stands ? 0 : time };
  const t = Math.max(0, time - enters);
  const steady = Math.max(0, from / pace - BRAKE / 2);
  const u = clamp01((t - steady) / BRAKE);
  const come = pace * (Math.min(t, steady) + BRAKE * (u - (u * u) / 2));
  // Either they slow down, or the ground takes over what they no longer cover. A foot never slips in both cases.
  return stands
    ? { away: from - come, rolled: 0, go: u < 1 ? 1 - u * u : 0, walked: Math.min(t, steady + BRAKE) }
    : { away: from - come, rolled: pace * t - come, go: 1, walked: t };
}

/** Seconds from setting off until they are at their place. */
export const arrival = ({ size, from = 0 }: Pick<WalkLayer, "size" | "from">) => Math.max(0, from / paceOf(size) - BRAKE / 2) + BRAKE;

/** The number they have counted up to, with as many figures as there will be in the end. */
function counted({ figures, counts, enters = 0, size, from }: WalkLayer, time: number): string {
  if (!counts) return figures;
  const share = clamp01((time - enters) / arrival({ size, from }));
  return String(Math.round(Number(figures) * (1 - (1 - share) ** 2))).padStart(figures.length, "0");
}

function drawStrip(ctx: Ctx, { box, strip }: WalkLayer, pictures: Picture[], rolled: number) {
  if (!strip) return;
  const { h, color, hole } = strip;
  const top = box.y + box.h - h;
  ctx.fillStyle = color;
  ctx.fillRect(box.x, top, box.w, h);
  const margin = h * 0.145;
  const [hw, hh, every] = [margin * 0.62, margin * 0.42, margin * 1.08];
  ctx.fillStyle = hole;
  ctx.beginPath();
  for (let x = box.x - wrap(rolled, every); x < box.x + box.w; x += every) {
    for (const y of [top + (margin - hh) / 2, top + h - (margin + hh) / 2]) ctx.roundRect(x, y, hw, hh, hh * 0.28);
  }
  ctx.fill();

  if (!pictures.length) return;
  const tall = h - margin * 2;
  const wide = tall / 1.5;
  const pitch = wide + tall * 0.045;
  const first = Math.floor(rolled / pitch);
  for (let i = first; box.x + i * pitch - rolled < box.x + box.w; i++) {
    const picture = pictures[wrap(i, pictures.length)];
    const area = { x: box.x + i * pitch - rolled, y: top + margin };
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(area.x, area.y, wide, tall, tall * 0.035);
    if (picture) {
      const scale = Math.max(wide / picture.width, tall / picture.height);
      const [w, h] = [picture.width * scale, picture.height * scale];
      ctx.clip();
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(picture, area.x + (wide - w) / 2, area.y + (tall - h) / 2, w, h);
    } else {
      ctx.fillStyle = hole;
      ctx.fill();
    }
    ctx.restore();
  }
}

/** One moment of the walk. */
export function drawWalk(ctx: Ctx, layer: WalkLayer, pictures: Picture[], time: number) {
  const { box, size, spots, ink, far, boots, sole, strip } = layer;
  const { away, rolled, go, walked } = journey(layer, time);
  drawStrip(ctx, layer, pictures, rolled);

  const leg = LEG * size;
  const walkers = [...counted(layer, time)].map((figure, i) => {
    const phase = walked * CADENCE + i * 0.29;
    const swing = phase * 4 * Math.PI;
    const { hip, middle = 30 } = FIGURES[figure];
    return { figure, hip, phase, x: box.x + spots[i] - away + ((hip - middle) / 100) * size, top: -leg * mix(1.12, 1.07 - Math.cos(swing) * 0.02, go), lean: go * (3 + Math.sin(swing + 0.6) * 1.4) };
  });

  ctx.save();
  // They come in from behind the edge of their own ground.
  if (away > 0) {
    ctx.beginPath();
    ctx.rect(box.x, box.y - size, box.w, box.h + size * 2);
    ctx.clip();
  }
  ctx.translate(0, box.y + box.h - (strip?.h ?? 0));
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.lineWidth = WEIGHT * size;
  const limb = (x: number, top: number, phase: number, rest: number, color: string, upper: string, under: string) => {
    const { at, turned } = foot(phase, leg, go, rest);
    ctx.save();
    ctx.translate(x, 0);
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.lineTo(...knee([0, top], at, leg));
    ctx.lineTo(...at);
    ctx.stroke();
    ctx.translate(...at);
    ctx.rotate(turned * RAD);
    boot(ctx, leg, upper, under);
    ctx.restore();
  };
  for (const { x, top, phase } of walkers) limb(x, top, phase + 0.5, -0.14, far, far, far);
  for (const { x, top, phase } of walkers) limb(x, top, phase, 0.08, ink, boots, sole);
  ctx.strokeStyle = ink;
  for (const { figure, hip, x, top, lean } of walkers) {
    ctx.save();
    ctx.translate(x, top);
    ctx.rotate(lean * RAD);
    ctx.translate((-hip / 100) * size, -TALL * size);
    ctx.stroke(figurePath(figure, size, TALL));
    ctx.restore();
  }
  ctx.restore();
}
