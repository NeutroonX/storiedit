import { NORTH, ROWS, STEP } from "@/lib/geo/atlas";
import { angle, between, facing, point, vector, type Point, type Vector } from "@/lib/geo/globe";
import type { GlobeLayer } from "./types";

type Ctx = CanvasRenderingContext2D;

const ROUND = Math.PI * 2;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => t * t * (3 - 2 * t);

/** Every dot of land, where it lies and to which country it belongs. */
interface Land {
  places: Float32Array;
  codes: string[];
}
let known: Land | null = null;

/** Works the dots out once. Asked for before the first frame, which would otherwise wait for them. */
export function land(): Land {
  if (known) return known;
  const [places, codes]: [number[], string[]] = [[], []];
  ROWS.split(" ").forEach((runs, row) => {
    const lat = NORTH - row * STEP;
    const n = Math.round((360 * Math.cos((lat * Math.PI) / 180)) / STEP);
    let i = 0;
    for (const [, code, length] of runs.matchAll(/(\.|[A-Z]{2})(\d+)/g)) {
      const end = i + Number(length);
      if (code === ".") i = end;
      for (; i < end; i++) {
        places.push(...vector({ lat, lon: -180 + ((i + (row % 2) / 2) * 360) / n }));
        codes.push(code);
      }
    }
  });
  return (known = { places: new Float32Array(places), codes });
}

/** Seconds the globe takes to turn from the end of the route to its resting place, and a country to light up. */
export const SETTLE = 1.3;
const LIGHTS = 0.45;
/** The eye looks this far ahead of and behind the route's tip, so that it does not turn at every stop. */
const CALM = 0.5;
const SAMPLES = 9;
/** Rows of equal brightness into which the dots are sorted, so that each row is drawn at once. */
const SHADES = 6;

interface Route {
  stops: Vector[];
  /** Seconds at which each stop is reached. */
  times: number[];
}

/** Longer ways take longer, though not by as much as they are longer. */
function plan({ route, flight }: GlobeLayer): Route {
  const stops = route.map(vector);
  const hops = stops.slice(1).map((stop, i) => 0.25 + Math.sqrt(angle(stops[i], stop)));
  const whole = hops.reduce((sum, hop) => sum + hop, 0) || 1;
  let at = flight.from;
  return { stops, times: [at, ...hops.map((hop) => (at += (hop / whole) * (flight.to - flight.from)))] };
}

/** The hop on which the route is at a moment, and how much of it is done. */
function progress({ times }: Route, time: number): { hop: number; share: number } {
  const hop = Math.max(0, times.findLastIndex((at) => at <= time));
  if (hop >= times.length - 1) return { hop: times.length - 1, share: 0 };
  return { hop, share: ease(clamp01((time - times[hop]) / (times[hop + 1] - times[hop]))) };
}

function tip(route: Route, time: number): Vector {
  const { hop, share } = progress(route, time);
  return share ? between(route.stops[hop], route.stops[hop + 1], share) : route.stops[hop];
}

/** The tip of the route runs along the upper half of the globe, since the lower one can be covered. The eye never climbs over a pole. */
const level = ({ lat, lon }: Point): Point => ({ lat: Math.max(-42, Math.min(38, lat - 22)), lon });

function eye(layer: GlobeLayer, route: Route, time: number | null): Point {
  const rest = layer.flight.to + SETTLE;
  if (time === null || time >= rest) return layer.view;
  const sum: Vector = [0, 0, 0];
  for (let i = 0; i < SAMPLES; i++) {
    const off = (i / (SAMPLES - 1)) * 2 - 1;
    const weight = 1 + Math.cos(off * Math.PI);
    tip(route, time + off * CALM).forEach((value, axis) => (sum[axis] += value * weight));
  }
  const followed = level(point(sum));
  const settling = ease(clamp01((time - layer.flight.to) / SETTLE));
  return settling ? point(between(vector(followed), vector(layer.view), settling)) : followed;
}

const rgba = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
};

export function drawGlobe(ctx: Ctx, layer: GlobeLayer, time: number | null) {
  const { box, color, ink } = layer;
  const r = Math.min(box.w, box.h) / 2;
  const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2];
  const route = plan(layer);
  const turn = facing(eye(layer, route, time));
  const now = time ?? Infinity;
  const alpha = ctx.globalAlpha;

  // The sea: a trace of colour towards the light, and a thin bright rim where the sky begins.
  const sea = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.55, r * 0.05, cx, cy, r);
  sea.addColorStop(0, rgba(color, 0.2));
  sea.addColorStop(0.62, rgba(color, 0.07));
  sea.addColorStop(1, rgba(color, 0.03));
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, ROUND);
  ctx.fillStyle = "#000000";
  ctx.fill();
  ctx.fillStyle = sea;
  ctx.fill();
  const sky = ctx.createRadialGradient(cx, cy, r, cx, cy, r * 1.07);
  sky.addColorStop(0, rgba(color, 0.3));
  sky.addColorStop(0.35, rgba(color, 0.08));
  sky.addColorStop(1, rgba(color, 0));
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.07, 0, ROUND);
  ctx.arc(cx, cy, r, 0, ROUND, true);
  ctx.fillStyle = sky;
  ctx.fill();

  drawGrid(ctx, turn, cx, cy, r, ink);

  const rim = ctx.createLinearGradient(cx - r * 0.7, cy - r, cx + r * 0.5, cy + r * 0.6);
  rim.addColorStop(0, rgba(ink, 0.95));
  rim.addColorStop(0.5, rgba(color, 0.6));
  rim.addColorStop(1, rgba(color, 0.1));
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, ROUND);
  ctx.strokeStyle = rim;
  ctx.lineWidth = r * 0.0052;
  ctx.stroke();

  const reached = new Map(layer.route.map(({ code }, i) => [code, ease(clamp01((now - route.times[i]) / LIGHTS))]));
  drawLand(ctx, turn, cx, cy, r, reached, ink, color);
  ctx.globalAlpha = alpha;
  drawRoute(ctx, route, now, turn, cx, cy, r, ink, color);
  ctx.globalAlpha = alpha;
}

/** A line every thirty degrees, and none where they would crowd together at the poles. */
function drawGrid(ctx: Ctx, turn: (place: Vector) => Vector, cx: number, cy: number, r: number, ink: string) {
  ctx.beginPath();
  const trace = (at: (step: number) => Point, steps: number) => {
    let drawing = false;
    for (let i = 0; i <= steps; i++) {
      const [x, y, near] = turn(vector(at(i)));
      if (near > 0) {
        if (drawing) ctx.lineTo(cx + x * r, cy - y * r);
        else ctx.moveTo(cx + x * r, cy - y * r);
      }
      drawing = near > 0;
    }
  };
  for (let lat = -75; lat <= 75; lat += 30) trace((i) => ({ lat, lon: i * 5 }), 72);
  for (let lon = 0; lon < 360; lon += 30) trace((i) => ({ lat: -75 + i * 5, lon }), 30);
  ctx.strokeStyle = rgba(ink, 0.07);
  ctx.lineWidth = r * 0.0028;
  ctx.stroke();
}

function drawLand(ctx: Ctx, turn: (place: Vector) => Vector, cx: number, cy: number, r: number, reached: ReadonlyMap<string, number>, ink: string, color: string) {
  const { places, codes } = land();
  const dark: number[][] = Array.from({ length: SHADES }, () => []);
  const bright: number[][] = Array.from({ length: SHADES }, () => []);
  for (let i = 0; i < codes.length; i++) {
    const [x, y, near] = turn([places[i * 3], places[i * 3 + 1], places[i * 3 + 2]]);
    if (near <= 0.015) continue;
    const shade = Math.min(SHADES - 1, Math.floor(near * SHADES));
    const lit = reached.get(codes[i]) ?? 0;
    (lit > 0.5 ? bright : dark)[shade].push(cx + x * r, cy - y * r);
  }
  const fill = (dots: number[], size: number, style: string) => {
    if (!dots.length) return;
    ctx.beginPath();
    for (let i = 0; i < dots.length; i += 2) {
      ctx.moveTo(dots[i] + size, dots[i + 1]);
      ctx.arc(dots[i], dots[i + 1], size, 0, ROUND);
    }
    ctx.fillStyle = style;
    ctx.fill();
  };
  const size = r * STEP * (Math.PI / 180) * 0.27;
  for (let shade = 0; shade < SHADES; shade++) {
    const near = (shade + 0.5) / SHADES;
    // Dots lie flat on the globe, so those towards the rim are seen from the side.
    const seen = size * (0.55 + 0.45 * near);
    fill(dark[shade], seen, rgba(ink, 0.1 + 0.3 * near));
    fill(bright[shade], seen * 1.55, rgba(color, 0.45 + 0.55 * near));
  }
}

/** How finely a hop is drawn, how high it rises for each radian it covers, and where along the rim it fades away. */
const FINE = 56;
const RISE = 0.05;
const DUSK = { from: 0.03, to: 0.34 };

function drawRoute(ctx: Ctx, route: Route, now: number, turn: (place: Vector) => Vector, cx: number, cy: number, r: number, ink: string, color: string) {
  const { stops, times } = route;
  const { hop: current, share } = progress(route, now);
  const alpha = ctx.globalAlpha;
  ctx.lineJoin = "round";
  ctx.lineWidth = r * 0.0056;
  ctx.strokeStyle = ink;
  let head: { x: number; y: number } | null = null;
  stops.slice(1).forEach((stop, i) => {
    const done = i < current ? 1 : i === current ? share : 0;
    if (!done) return;
    const rise = Math.min(0.1, angle(stops[i], stop) * RISE);
    const at = (along: number) => {
      const high = 1 + rise * Math.sin(Math.PI * along);
      const [x, y, near] = turn(between(stops[i], stop, along));
      return { x: cx + x * high * r, y: cy - y * high * r, light: ease(clamp01((near - DUSK.from) / (DUSK.to - DUSK.from))) };
    };
    const steps = Math.max(2, Math.ceil(FINE * done));
    const points = Array.from({ length: steps + 1 }, (_, n) => at((n / steps) * done));
    // Stretches of one brightness are drawn in one go, since the ends of see-through strokes would show where they meet.
    for (let n = 0; n < steps;) {
      const light = Math.round(points[n].light * 10);
      ctx.beginPath();
      ctx.moveTo(points[n].x, points[n].y);
      do {
        n++;
        ctx.lineTo(points[n].x, points[n].y);
      } while (n < steps && Math.round(points[n].light * 10) === light);
      ctx.globalAlpha = alpha * 0.85 * (light / 10);
      if (light) ctx.stroke();
    }
    if (done < 1 && points[steps].light > 0.2) head = points[steps];
  });
  ctx.globalAlpha = alpha;
  const mark = (x: number, y: number, size: number, style: string) => {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, ROUND);
    ctx.fillStyle = style;
    ctx.fill();
  };
  stops.forEach((stop, i) => {
    const landed = clamp01((now - times[i]) / LIGHTS);
    const [x, y, near] = turn(stop);
    if (!landed || near <= 0.03) return;
    const [px, py] = [cx + x * r, cy - y * r];
    ctx.globalAlpha = alpha * clamp01(near * 4) * landed;
    mark(px, py, r * 0.023, "#000000");
    ctx.beginPath();
    ctx.arc(px, py, r * (0.021 + 0.05 * (1 - ease(landed))), 0, ROUND);
    ctx.strokeStyle = color;
    ctx.lineWidth = r * 0.006;
    ctx.stroke();
    mark(px, py, r * 0.0105, ink);
  });
  ctx.globalAlpha = alpha;
  if (head) {
    const { x, y } = head as { x: number; y: number };
    mark(x, y, r * 0.03, rgba(ink, 0.25));
    mark(x, y, r * 0.0135, ink);
  }
}
