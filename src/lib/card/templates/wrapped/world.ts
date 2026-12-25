import type { Group } from "@/lib/film/wrapped";
import { bestView, clear, distance, EQUATOR, facing, vector } from "@/lib/geo/globe";
import { placeOf, type Place } from "@/lib/geo/places";
import { t } from "@/lib/words";
import { land, SETTLE } from "../../globe";
import { line } from "../../text";
import type { Box, Layer, Stage } from "../../types";
import { block, small, title } from "../parts";
import { count, films, foot, opening, type Show, type WrappedSlide } from "./parts";

/** A country the year led to, and the day it first did. */
interface Stop extends Place {
  name: string;
  count: number;
  first: string;
}

const stopOf = ({ name, count: n, films: all }: Group): Stop[] => {
  const place = placeOf(name);
  return place ? [{ ...place, name, count: n, first: all.map(({ entry }) => entry.watchedOn!).sort()[0] }] : [];
};

/** The route stops at this many countries at most, those with the most films. The list has room for as many. */
const STOPS = 14;
const ROWS = 5;
const LABELS = 6;
/** Names too long for a label on the globe. */
const SHORT: Record<string, string> = { "United Arab Emirates": "UAE", "Bosnia and Herzegovina": "Bosnia", "Dominican Republic": "Dominican Rep." };
const FLIES = { from: 0.7, least: 1.6, each: 0.36, most: 4.2 };

/** The globe, with a route from country to country in the order the films led there. */
export function world({ w }: Show): WrappedSlide | null {
  const n = w.countries.length;
  const route = w.countries.flatMap(stopOf).slice(0, STOPS).sort((a, b) => a.first.localeCompare(b.first));
  if (route.length < 2) return null;
  const way = distance(route);
  const rounds = way / EQUATOR;
  const far = n >= 5 && way > EQUATOR / 2;
  const spoken = w.languages.length;
  const km = count(Math.round(way / 100) * 100);
  const travelled = rounds >= 1.1 ? t("{km} km, or {n} times round the Earth", { km, n: count(rounds, 1) }) : t("{km} km from the first to the last", { km });
  const places = [t(n === 1 ? "{n} country" : "{n} countries", { n: count(n) }), spoken > 1 ? t("{n} languages", { n: count(spoken) }) : null].filter(Boolean).join(", ");
  const arrives = FLIES.from + Math.min(FLIES.most, Math.max(FLIES.least, route.length * FLIES.each));
  const rests = arrives + SETTLE;
  return {
    id: "world",
    name: "Countries",
    says: `${t("{n} countries: {list}", { n: count(n), list: w.countries.map((country) => `${country.name} (${country.count})`).join(", ") })}. ${travelled}. ${t("Languages: {list}", { list: w.languages.map(({ name }) => name).join(", ") })}`,
    lit: w.countries[0].films[0],
    seconds: rests + 2.6,
    build(stage) {
      land();
      const { safe, palette } = stage;
      const top = opening(stage, places, far ? t("Around the world in {films}", { films: films(w.films.length) }) : t("Where your films came from"), { h: 0.145 });
      const under = small(stage, "way", "Distance", travelled, { x: safe.x, y: top.end + 22, w: safe.w }, { size: 32 })!;
      const list = countries(stage, w.countries, safe.y + safe.h - 74);
      const r = 506;
      const globe: Box = { x: stage.w / 2 - r, y: foot(under) + 46, w: r * 2, h: r * 2 };
      const view = bestView(route.map((stop) => ({ ...stop, weight: 1 + Math.log2(stop.count) * 0.35 })));
      return [
        { type: "globe", id: "globe", label: "Globe", box: globe, color: palette.tint, ink: palette.ink, route, flight: { from: FLIES.from, to: arrives }, view, enter: "fade", at: 0, takes: 0.9 },
        block("shade", { x: 0, y: list.top - 190, w: stage.w, h: 192 }, palette.ground, { fixed: true, veil: { from: 0, to: 1 }, label: "Shade" }),
        block("floor", { x: 0, y: list.top, w: stage.w, h: stage.h - list.top }, palette.ground, { fixed: true, label: "Shade" }),
        ...labels(stage, route, view, globe, list.top - 70).map((layer) => ({ ...layer, enter: "fade" as const, at: rests - 0.35, takes: 0.5 })),
        ...top.layers,
        under,
        ...list.layers.map((layer) => ({ ...layer, at: 0.9 + ((layer.box.y - list.top) / 320) * 0.7 })),
      ];
    },
  };
}

/** The countries by number of films, in two columns that end above `end`. */
function countries(stage: Stage, all: Group[], end: number): { layers: Layer[]; top: number } {
  const { safe, palette } = stage;
  const columns = all.length > 4 ? 2 : 1;
  const room = ROWS * columns;
  const left = all.length > room ? all.length - room + 1 : 0;
  const shown = left ? all.slice(0, room - 1) : all;
  const rows = Math.ceil((shown.length + (left ? 1 : 0)) / columns);
  const [gap, pitch] = [48, 60];
  const wide = (safe.w - gap * (columns - 1)) / columns;
  const top = end - rows * pitch;
  const layers = [...shown.map(({ name, count: n }) => [name, count(n)]), ...(left ? [[t("{n} more", { n: count(left) }), ""]] : [])].flatMap(([name, number], i): Layer[] => {
    const box = { x: safe.x + Math.floor(i / rows) * (wide + gap), y: top + (i % rows) * pitch, w: wide };
    const face = { ...stage.faceOf("poster"), tracking: 0.004 };
    const text = title(stage, name, { ...box, y: 0, w: wide - 96, h: 31 }, { face, maxLines: 1, maxSize: 60, id: `name-${i}`, label: "Country", color: number ? palette.ink : palette.dim });
    const figure = title(stage, number || " ", { ...box, y: 0, h: 31 }, { face, maxLines: 1, maxSize: 60, align: "right", id: `films-${i}`, label: "Films", color: palette.tint });
    const middle = box.y + pitch / 2;
    return [
      { ...text, box: { ...text.box, y: middle - text.box.h / 2 } },
      { ...figure, box: { ...figure.box, y: middle - figure.box.h / 2 } },
      ...(i % rows < rows - 1 ? [block(`rule-${i}`, { ...box, y: box.y + pitch - 1, h: 2 }, palette.ink, { alpha: 0.16, label: "Line" })] : []),
    ];
  });
  return { layers, top };
}

/** Names beside the stops with the most films, where the globe comes to rest and there is room for them. */
function labels(stage: Stage, route: Stop[], view: { lat: number; lon: number }, globe: Box, floor: number): Layer[] {
  const { palette, type, strong } = stage;
  const r = globe.w / 2;
  const turn = facing(view);
  const spots = route.map((stop) => {
    const seen = turn(vector(stop));
    return { stop, seen, x: globe.x + r + seen[0] * r, y: globe.y + r - seen[1] * r };
  });
  const [size, h, pad, off] = [27, 46, 19, 25];
  const taken: Box[] = spots.map(({ x, y }) => ({ x: x - 16, y: y - 16, w: 32, h: 32 }));
  const free = (box: Box) => box.x > 24 && box.x + box.w < stage.w - 24 && box.y > globe.y + 12 && box.y + h < floor && !taken.some((other) => box.x < other.x + other.w && box.x + box.w > other.x && box.y < other.y + other.h && box.y + box.h > other.y);
  const placed: Layer[] = [];
  for (const { stop, seen, x, y } of [...spots].sort((a, b) => b.stop.count - a.stop.count)) {
    if (placed.length >= LABELS * 3 || clear(seen) < 0.35) continue;
    const name = SHORT[stop.name] ?? stop.name;
    const w = pad * 2 + type.width(name, strong, size);
    const box = [
      { x: x + off, y: y - h / 2 },
      { x: x - off - w, y: y - h / 2 },
      { x: x - w / 2, y: y - off - h },
      { x: x - w / 2, y: y + off },
      { x: x + 12, y: y - off - h + 6 },
      { x: x - 12 - w, y: y - off - h + 6 },
      { x: x + 12, y: y + off - 6 },
      { x: x - 12 - w, y: y + off - 6 },
    ].map((corner) => ({ ...corner, w, h })).find(free);
    if (!box) continue;
    taken.push(box);
    placed.push(
      block(`pill-${stop.code}`, box, "#0b0b0d", { radius: h / 2, alpha: 0.86, label: "Label" }),
      block(`edge-${stop.code}`, { x: box.x + 1, y: box.y + 1, w: w - 2, h: h - 2 }, palette.ink, { radius: h / 2, stroke: 2, alpha: 0.22, label: "Label" }),
      line(stage, name, { x: box.x + pad, y: box.y + (h - size * 1.3) / 2, w }, { id: `label-${stop.code}`, label: "Label", size, face: strong }),
    );
  }
  return placed;
}
