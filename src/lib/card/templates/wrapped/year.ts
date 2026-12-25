import { posterOf, type Seen } from "@/lib/film/wrapped";
import { t } from "@/lib/words";
import { fromHex, rgbToOklch } from "../../color";
import { tone } from "../../made/pen";
import type { Box, Layer } from "../../types";
import { block, formatDate, small, stack, title, turned } from "../parts";
import { base, called, count, counting, cover, day, FIGURES, figures, films, foot, full, monthName, onPicture, opening, picture, roof, shade, spread, still, timed, tintOf, vivid, walkers, type Show, type WrappedSlide } from "./parts";

const LEADER = { from: 3, each: 0.85 };
const OPENS = LEADER.from * LEADER.each;

/** A countdown, then the year walks in on its own legs and goes on along a strip of its posters. */
export function intro({ w, who }: Show): WrappedSlide {
  return {
    id: "intro",
    name: "Intro",
    says: [t("Your {year} in film", { year: w.year }), called(who)].filter(Boolean).join(", "),
    lit: w.top[0] ?? w.films[0],
    signed: false,
    seconds: 7.5,
    build(stage) {
      const { safe, palette } = stage;
      const name = { ...stage.faceOf("system"), weight: 600, tracking: -0.03 };
      const strip = 400;
      const top = safe.y + 330;
      const box = { x: 0, y: top, w: stage.w, h: base(stage) - top };
      return [
        ...stack([
          [small(stage, "kicker", "Heading", t(called(who) ? "A year in film by" : "Your year in film"), { ...safe, y: 0 }, { size: 32, strong: true, color: palette.tint }), 0],
          [title(stage, called(who) ?? String(w.year), { x: safe.x, y: 0, w: safe.w, h: 76 }, { face: name, maxLines: 1, maxSize: 98, id: "name", label: "Name" }), 24],
          [who.name && who.username ? small(stage, "username", "Username", `@${who.username}`, { ...safe, y: 0 }, { size: 32, color: palette.dim }) : null, 26],
        ], { top: safe.y }).map((layer, i) => ({ ...layer, at: OPENS + 0.35 + i * 0.16 })),
        walkers(stage, "year", String(w.year), box, {
          pad: safe.x, enter: "fade", at: OPENS, takes: 0.2, enters: OPENS + 0.1, from: stage.w * 0.94,
          strip: { h: strip, pictures: spread(w.films.flatMap((film) => posterOf(film) ?? []), 24), color: tone(palette.tint, 0.25, 0.5), hole: palette.ground },
        }),
        { type: "leader", id: "leader", label: "Countdown", box: full(stage), fixed: true, until: OPENS, ...LEADER, color: "#e9e4d8" },
      ];
    },
  };
}

/** Walls of posters sliding past each other, with the count beneath. */
export function filmCount(show: Show): WrappedSlide {
  const { w } = show;
  const n = w.seen.length;
  const last = w.before === null ? null : n - w.before;
  const notes = [
    w.rewatches ? t(w.rewatches === 1 ? "One of them a rewatch" : "{n} of them rewatches", { n: count(w.rewatches) }) : t("All of them for the first time"),
    last === null ? null : last === 0 ? t("As many as in {year}", { year: w.year - 1 }) : t(last > 0 ? "{n} more than in {year}" : "{n} fewer than in {year}", { n: count(Math.abs(last)), year: w.year - 1 }),
  ];
  return {
    id: "films",
    name: "Films",
    says: [t("{films} in {year}", { films: films(n), year: w.year }), ...notes].filter(Boolean).join(". "),
    lit: vivid(show, w.top.slice(1)) ?? w.films[0],
    seconds: 5.5,
    build(stage) {
      const { safe, palette } = stage;
      const posters = spread(w.films.flatMap((film) => posterOf(film) ?? []), 40);
      const [tw, gap, rows, across] = [232, 18, 5, 8];
      const [th, angle] = [tw * 1.5, -11];
      const middle = { x: stage.w / 2, y: stage.h * 0.34 };
      const wall = posters.length
        ? Array.from({ length: rows * across }, (_, i) => {
          const [row, column] = [Math.floor(i / across), i % across];
          const box = { x: middle.x + (column - across / 2 + (row % 2) / 2) * (tw + gap), y: middle.y + (row - rows / 2) * (th + gap), w: tw, h: th };
          return picture(`film-${i}`, posters[i % posters.length], box, { fixed: true, radius: 18, crop: { x: 0.5, y: 0.5, zoom: 1 }, enter: "fade", at: 0, takes: 0.6, drift: { x: -150 - row * 34 } });
        })
        : [];
      const words = stack([
        [title(stage, t(n === 1 ? "film in {year}" : "films in {year}", { year: w.year }), { x: safe.x, y: 0, w: safe.w, h: 112 }, { maxLines: 1, maxSize: 180, id: "caption", label: "Caption" }), 0],
        ...notes.map((note, i): [Layer | null, number] => [small(stage, `note-${i}`, "Note", note, { x: safe.x, y: 0, w: safe.w }, { size: 36, color: i ? palette.dim : palette.ink }), i ? 4 : 30]),
      ], { bottom: base(stage) });
      const ground = words[0].box.y - 52;
      const area = { x: 0, y: ground - 690, w: stage.w, h: 690 };
      return [
        ...turned(wall, angle, middle),
        ...shade(stage, 0.17, 0.66),
        ...roof(stage),
        block("ground", { x: 0, y: ground, w: stage.w, h: 5 }, palette.tint, { label: "Ground", grows: "right", at: 0.1, takes: 1 }),
        walkers(stage, "figure", String(n), area, { align: "left", pad: safe.x, counts: true, stands: true, enters: 0.3, from: stage.w * 0.72 }),
        ...words.map((layer, i) => ({ ...layer, at: 0.9 + i * 0.14 })),
      ];
    },
  };
}

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** The month with the most films as a calendar page of posters, and the twelve months in a row beneath. */
export function calendar({ w }: Show): WrappedSlide {
  const { index, count: most } = w.month;
  const month = monthName(index);
  const facts = [
    w.weekday.count > 1 ? { value: t("{day}s", { day: w.weekday.name }), label: t("your usual film day") } : null,
    w.streak > 1 ? { value: t("{n} days", { n: w.streak }), label: t("your longest streak") } : null,
    w.fullest.count > 1 ? { value: t("{n} films", { n: w.fullest.count }), label: t("in one day, on {day}", { day: day(w.fullest.date) }) } : null,
    w.pause > 1 ? { value: t("{n} days", { n: w.pause }), label: t("your longest break") } : null,
  ];
  const date = (i: number) => `${w.year}-${String(index + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
  return {
    id: "calendar",
    name: "Calendar",
    says: [t("{films} in {month}", { films: films(most), month }), ...facts.flatMap((fact) => (fact ? `${fact.value} ${fact.label}` : []))].join(". "),
    lit: [...w.days].find(([iso]) => Number(iso.slice(5, 7)) === index + 1)?.[1][0] ?? w.films[0],
    seconds: 6,
    build(stage) {
      const { safe, palette } = stage;
      const top = opening(stage, t("{films} in one month", { films: films(most) }), t("{month} was your month", { month }));
      const lead = (new Date(Date.UTC(w.year, index, 1)).getUTCDay() + 6) % 7;
      const length = new Date(Date.UTC(w.year, index + 1, 0)).getUTCDate();
      const gap = 10;
      const cell = (safe.w - gap * 6) / 7;
      const bars = year(stage, w.months, index, base(stage) - FIGURES - 44);
      const start = top.end + 98;
      const pitch = (bars.top - 40 - start + gap) / Math.ceil((lead + length) / 7);
      const tiles = Array.from({ length }, (_, i): (Layer | null)[] => {
        const box: Box = { x: safe.x + ((lead + i) % 7) * (cell + gap), y: start + Math.floor((lead + i) / 7) * pitch, w: cell, h: pitch - gap };
        const seen = (w.days.get(date(i)) ?? []).filter(posterOf).slice(0, 3);
        const at = 0.6 + (i / length) * 1.3;
        if (!seen.length) {
          return [
            block(`empty-${i}`, box, palette.ink, { radius: 16, alpha: 0.07, label: "Day", enter: "fade", at: 0.3, takes: 0.5 }),
            { ...small(stage, `number-${i}`, "Day", String(i + 1), { x: box.x, y: box.y + box.h / 2 - 20, w: box.w }, { size: 25, align: "center", color: palette.dim })!, alpha: 0.6, enter: "fade", at: 0.3, takes: 0.5 },
          ];
        }
        // Films of one day share its place.
        const wide = (box.w - 4 * (seen.length - 1)) / seen.length;
        return seen.map((film, n) => {
          const place = { ...box, x: box.x + n * (wide + 4), w: wide };
          return timed(cover(film, place, { id: `day-${i}-${n}`, radius: seen.length > 1 ? 10 : 16 }), { enter: "zoom", at: at + n * 0.08, takes: 0.55 });
        });
      });
      return [
        ...top.layers,
        ...WEEKDAYS.map((name, i) => {
          const chosen = name === w.weekday.name;
          return { ...small(stage, `weekday-${i}`, "Weekday", t(name).slice(0, 1), { x: safe.x + i * (cell + gap), y: start - 54, w: cell }, { size: 25, align: "center", strong: chosen, color: chosen ? palette.tint : palette.dim })!, enter: "fade" as const, at: 0.3, takes: 0.5 };
        }),
        ...tiles.flat(),
        ...bars.layers,
        ...figures(stage, facts),
      ];
    },
  };
}

/** A bar for each month, standing on its letter. `end` is where the letters end. */
function year(stage: Parameters<WrappedSlide["build"]>[0], months: number[], best: number, end: number): { layers: (Layer | null)[]; top: number } {
  const { safe, palette } = stage;
  const [tall, wide, letter] = [78, 46, 38];
  const pitch = (safe.w - wide) / 11;
  const floor = end - letter - 8;
  const peak = Math.max(...months, 1);
  const layers = months.flatMap((n, i): (Layer | null)[] => {
    const h = n ? Math.max(12, (n / peak) * tall) : 5;
    const x = safe.x + i * pitch;
    const chosen = i === best;
    const at = 1.2 + i * 0.05;
    return [
      block(`bar-${i}`, { x, y: floor - h, w: wide, h }, chosen ? palette.tint : palette.ink, { radius: n ? 8 : 2.5, alpha: chosen ? 1 : n ? 0.42 : 0.16, label: "Month", grows: "up", at }),
      { ...small(stage, `month-${i}`, "Month", monthName(i).slice(0, 1), { x: x - 10, y: floor + 8, w: wide + 20 }, { size: 23, align: "center", strong: chosen, color: chosen ? palette.tint : palette.dim })!, enter: "fade", at },
      n ? { ...small(stage, `total-${i}`, "Films", count(n), { x: x - 10, y: floor - h - 38, w: wide + 20 }, { size: 22, align: "center", strong: true, color: chosen ? palette.tint : palette.ink })!, enter: "fade", at: at + 0.4 } : null,
    ];
  });
  return { layers, top: floor - tall - 38 };
}

/** The year's first film above, its latest below. */
export function ends({ w }: Show): WrappedSlide | null {
  const [a, b] = [w.seen[0], w.seen.at(-1)!];
  if (w.films.length < 2) return null;
  const apart = Math.round((Date.parse(b.entry.watchedOn!) - Date.parse(a.entry.watchedOn!)) / 86_400_000);
  return {
    id: "ends",
    name: "First and latest",
    says: t("It began with {a} on {day} and most recently you watched {b}", { a: a.entry.title, day: day(a.entry.watchedOn!), b: b.entry.title }),
    lit: b,
    seconds: 5.5,
    build(stage) {
      const { safe, palette } = stage;
      const [edge, gap] = [36, 26];
      const start = safe.y - 8;
      const h = (base(stage) + 8 - start - gap) / 2;
      const half = (seen: Seen, label: string, i: number): (Layer | null)[] => {
        const box = { x: edge, y: start + i * (h + gap), w: stage.w - edge * 2, h };
        const text = { x: safe.x, w: safe.w };
        return [
          still(`still-${i}`, seen, box, { radius: 56, fades: [{ edge: "bottom", reach: 0.82, solid: 0.12 }], enter: i ? "right" : "left", at: 0.1 + i * 0.35, takes: 0.9 }),
          ...stack([
            [onPicture(stage, `label-${i}`, label, { ...text, y: 0 }), 0],
            [title(stage, seen.entry.title, { ...text, y: 0, h: h * 0.27 }, { maxLines: 2, maxSize: 190, id: `title-${i}`, color: palette.tint }), 16],
            [small(stage, `date-${i}`, "Date", formatDate(seen.entry.watchedOn, "long"), { ...text, y: 0 }, { size: 32 }), 20],
          ], { bottom: foot({ box }) - 34 }).map((layer, n) => ({ ...layer, at: 0.6 + i * 0.9 + n * 0.12 })),
        ];
      };
      const pill: Box = { x: stage.w / 2 - 170, y: start + h + gap / 2 - 40, w: 340, h: 80 };
      return [
        ...half(a, t("It began with"), 0),
        ...half(b, t("The latest"), 1),
        ...(apart > 1
          ? [
            block("pill", pill, palette.tint, { radius: 40, label: "Pill", at: 1.4, enter: "zoom" }),
            { ...small(stage, "apart", "Days apart", t("{n} days later", { n: apart }), { x: pill.x + 20, y: pill.y + 17, w: pill.w - 40 }, { size: 29, strong: true, align: "center", color: palette.onTint })!, at: 1.4, enter: "zoom" as const },
          ]
          : []),
      ];
    },
  };
}

const MINUTES = 24 * 60;

/** The year wound up like a reel: a turn for every 24 hours, and on it a stretch for every film in its own colour. */
export function hours(show: Show): WrappedSlide | null {
  const { w } = show;
  const total = Math.round(w.minutes / 60);
  if (total < 2) return null;
  const [whole, rest] = [Math.floor(total / 24), total % 24];
  const plural = (n: number, one: string, many: string) => t(n === 1 ? one : many, { n: count(n) });
  const spent = [whole && plural(whole, "{n} day", "{n} days"), rest && plural(rest, "{n} hour", "{n} hours")].filter(Boolean).join(t(" and "));
  const favourite = w.top[0];
  const runtime = favourite?.details?.runtime;
  const times = runtime ? Math.round(w.minutes / runtime) : 0;
  const notes = [
    times > 1 ? t("Enough to watch {film} {n} times", { film: favourite.entry.title, n: count(times) }) : null,
    w.timed < w.seen.length ? t("Counted from {n} of {total} films", { n: count(w.timed), total: count(w.seen.length) }) : t("One turn for every 24 hours, one colour for every film"),
  ];
  return {
    id: "hours",
    name: "Hours",
    says: [t("{n} hours in the dark, which is {spent}", { n: count(total), spent }), ...notes].filter(Boolean).join(". "),
    lit: favourite ?? w.films[0],
    seconds: 6.5,
    build(stage) {
      const { safe, palette } = stage;
      const top = opening(stage, t("Your screen time"), null);
      const outer = safe.w / 2 + 8;
      const turns = Math.ceil(w.minutes / MINUTES);
      const pitch = Math.min(112, (outer - 184) / turns);
      const inner = outer - pitch * turns;
      const [cx, cy] = [stage.w / 2, top.end + 34 + outer];
      const stroke = pitch * 0.76;
      const ring = (turn: number): Box => {
        const r = inner + pitch * turn + (pitch + stroke) / 2;
        return { x: cx - r, y: cy - r, w: r * 2, h: r * 2 };
      };
      let end = 0;
      const reel = w.seen.flatMap((film, i): Layer[] => {
        const [from, to] = [end, (end += film.details?.runtime ?? 0)];
        const pieces: Layer[] = [];
        for (let start = from; start < to; ) {
          const turn = Math.floor(start / MINUTES);
          const stop = Math.min(to, (turn + 1) * MINUTES);
          const box = ring(turn);
          const split = 4 / (Math.PI * (box.w - stroke));
          const at = 0.3 + (start / w.minutes) * 2.6;
          pieces.push(block(`film-${i}-${turn}`, box, tintOf(show, film), { stroke, arc: Math.max(0.001, (stop - start) / MINUTES - split), cut: true, rotate: (start / MINUTES) * 360, grows: "round", at, takes: 0.25 + ((stop - start) / w.minutes) * 4, label: "Film" }));
          start = stop;
        }
        return pieces;
      });
      const figure = title(stage, count(total), { x: cx - inner + 26, y: 0, w: (inner - 26) * 2, h: 176 }, { maxLines: 1, maxSize: 300, align: "center", id: "hours", label: "Figure" });
      const placed = { ...figure, box: { ...figure.box, y: cy - figure.box.h / 2 - 28 } };
      return [
        ...top.layers,
        ...Array.from({ length: turns }, (_, i) => block(`track-${i}`, ring(i), palette.ink, { stroke, arc: 1, alpha: 0.07, fixed: true, label: "Turn" })),
        ...reel,
        counting(placed, total, "center"),
        small(stage, "unit", "Unit", t("hours"), { x: cx - inner, y: foot(placed) + 14, w: inner * 2 }, { size: 34, align: "center", color: palette.dim }),
        ...stack([
          [title(stage, spent, { x: safe.x, y: 0, w: safe.w, h: 200 }, { maxLines: 2, maxSize: 170, id: "head", label: "Headline" }), 0],
          ...notes.map((note, i): [Layer | null, number] => [small(stage, `note-${i}`, "Note", note, { x: safe.x, y: 0, w: safe.w }, { size: i ? 28 : 34, color: i ? palette.dim : palette.ink }), i ? 4 : 26]),
        ], { bottom: base(stage) }),
      ];
    },
  };
}

/** Where on the wheel each colour ends, by hue. Colours with hardly any strength count as silver. */
const HUES: [name: string, to: number][] = [["pink", 8], ["red", 41], ["orange", 74], ["gold", 100], ["yellow", 118], ["green", 166], ["teal", 215], ["blue", 285], ["purple", 325], ["pink", 360]];
function colourOf(hex: string): string {
  const { c, h } = rgbToOklch(fromHex(hex));
  return c < 0.035 ? "silver" : HUES.find(([, to]) => h < to)![0];
}

/** A stripe for every film in the colour of its poster, from the first watched to the last. */
export function colours(show: Show): WrappedSlide | null {
  const { w } = show;
  const shown = w.seen.filter(posterOf);
  if (w.films.length < 6) return null;
  const found = new Map<string, Seen[]>();
  for (const film of w.films.filter(posterOf)) {
    const name = colourOf(tintOf(show, film));
    found.set(name, [...(found.get(name) ?? []), film]);
  }
  const ranked = [...found].sort((a, b) => b[1].length - a[1].length);
  if (ranked.length < 2) return null;
  const [first] = ranked;
  const best = (all: Seen[]) => w.top.find((film) => all.includes(film)) ?? all[0];
  return {
    id: "colours",
    name: "Colours",
    says: `${t("Your year in colour, from the posters")}. ${ranked.map(([name, all]) => `${t(name)}: ${films(all.length)}`).join(". ")}`,
    lit: vivid(show, first[1]),
    seconds: 6,
    build(stage) {
      const { palette } = stage;
      const top = opening(stage, t("The colour of every poster"), t("Your year was {colour}", { colour: t(first[0]) }), { h: 0.14 });
      const [start, end] = [top.end + 64, base(stage) - FIGURES - 110];
      const wide = stage.w / shown.length;
      const dates = { y: end + 18, w: 300 };
      return [
        ...top.layers,
        ...shown.map((film, i) => block(`stripe-${i}`, { x: i * wide, y: start, w: wide + 0.6, h: end - start }, tintOf(show, film), { label: "Film", grows: "up", at: 0.35 + (i / shown.length) * 1.5, takes: 0.8 })),
        { ...small(stage, "from", "Date", day(shown[0].entry.watchedOn!, "short"), { x: stage.safe.x, ...dates }, { size: 25, color: palette.dim })!, id: "first-day", at: 1.6 },
        { ...small(stage, "to", "Date", day(shown.at(-1)!.entry.watchedOn!, "short"), { x: stage.safe.x + stage.safe.w - dates.w, ...dates }, { size: 25, align: "right", color: palette.dim })!, id: "last-day", at: 1.6 },
        ...figures(stage, ranked.slice(0, 3).map(([name, all]) => ({ value: `${count(all.length)} ${t(name)}`, label: t("like {film}", { film: best(all).entry.title }) }))),
      ];
    },
  };
}
