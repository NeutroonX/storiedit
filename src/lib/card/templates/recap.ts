import { translateLoose, type Message } from "@/lib/i18n";
import type { RecapStats, Tally } from "@/lib/film/stats";
import type { MatchResult, SharedFilm } from "@/lib/film/match";
import type { Layer, Stage } from "../types";
import { rail, wall } from "./set";
import { backdrop, block, formatRating, handle, isWide, names as joinNames, poster, say, small, stack, title } from "./parts";

export interface RecapSlide {
  id: string;
  name: Message;
  build: (stage: Stage) => (Layer | null)[];
}

const count = (stage: Stage, n: number, digits = 0) => n.toLocaleString(stage.locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const films = (stage: Stage, n: number) => say(stage, n === 1 ? "{n} film" : "{n} films", { n: count(stage, n) });

function heading(stage: Stage, text: string) {
  const { safe } = stage;
  return title(stage, text, { x: safe.x, y: safe.y, w: safe.w, h: safe.h * 0.2 }, { align: "stagger", maxLines: 2, maxSize: 260 });
}

function columns(stage: Stage, data: { label: string; count: number }[], top: number, id: string): Layer[] {
  const { safe, palette } = stage;
  const peak = Math.max(1, ...data.map((item) => item.count));
  const gap = data.length > 14 ? 6 : 14;
  const w = (safe.w - gap * (data.length - 1)) / data.length;
  const floor = safe.y + safe.h - 130;
  const room = floor - top - 60;
  return data.flatMap((item, i) => {
    const x = safe.x + i * (w + gap);
    const h = item.count ? Math.max(8, (item.count / peak) * room) : 3;
    const at = { x: x - gap, w: w + gap * 2 };
    return [
      block(`${id}-${i}`, { x, y: floor - h, w, h }, item.count === peak ? palette.tint : palette.ink, { radius: Math.min(10, w / 4), grows: "up", label: "Bar" }),
      item.count ? small(stage, `${id}-count-${i}`, "Count", String(item.count), { ...at, y: floor - h - 46 }, { align: "center", size: 28 }) : null,
      item.label ? small(stage, `${id}-label-${i}`, "Label", item.label, { ...at, y: floor + 14 }, { align: "center", size: 26, color: palette.dim }) : null,
    ].filter((layer) => layer !== null);
  });
}

function ranking(stage: Stage, rows: Tally[], top: number, bottom: number): Layer[] {
  const { safe, palette } = stage;
  const peak = Math.max(1, ...rows.map((row) => row.count));
  const pitch = Math.min(210, (bottom - top) / rows.length);
  return rows.flatMap((row, i) => {
    const y = top + i * pitch;
    const name = title(stage, row.name, { x: safe.x, y, w: safe.w - 130, h: pitch * 0.46 }, { maxLines: 1, maxSize: 96, color: i ? palette.ink : palette.tint, id: `rank-${i}`, label: "Name" });
    return [
      name,
      small(stage, `rank-count-${i}`, "Count", String(row.count), { x: safe.x + safe.w - 120, y: y + name.box.h / 2 - 28, w: 120 }, { align: "right", size: 44, strong: true }),
      block(`rank-bar-${i}`, { x: safe.x, y: y + name.box.h + 22, w: (safe.w * row.count) / peak, h: 6 }, i ? palette.dim : palette.tint, { grows: "right", label: "Bar" }),
    ].filter((layer) => layer !== null);
  });
}

function figure(stage: Stage, value: string, caption: string, notes: (string | null)[], art: string | null): (Layer | null)[] {
  const { safe, palette } = stage;
  const big = title(stage, value, { x: safe.x, y: safe.y, w: safe.w, h: safe.h * 0.46 }, { maxLines: 1, maxSize: 900, color: palette.tint, id: "figure", label: "Figure" });
  const under = title(stage, caption, { x: safe.x, y: big.box.y + big.box.h + 50, w: safe.w, h: safe.h * 0.16 }, { maxLines: 2, maxSize: 170, id: "caption", label: "Caption" });
  return [
    backdrop(art, { x: 0, y: 0, w: stage.w, h: stage.h }, "tinted", { dim: 0.55, fades: [{ edge: "bottom", reach: 0.6, solid: 0.15 }] }),
    big,
    under,
    ...stack(
      notes.map((note, i): [Layer | null, number] => [small(stage, `note-${i}`, "Note", note, { x: safe.x, y: 0, w: safe.w }, { size: 40 }), 8]),
      { bottom: safe.y + safe.h - 80 },
    ),
    handle(stage, { x: safe.x, y: safe.y + safe.h - 40, w: safe.w }),
  ];
}

function openingTitle(stage: Stage, { label, films: n }: RecapStats): string {
  if (/^\d{4}$/.test(label)) return say(stage, "{films} in {year}", { films: films(stage, n), year: label });
  return `${translateLoose(stage.locale, label)}: ${films(stage, n)}`;
}

/** Slides appear only when the diary holds enough to fill them. */
export function recapSlides(stats: RecapStats): RecapSlide[] {
  const art = stats.top[0]?.poster ?? null;
  const slides: (RecapSlide | false)[] = [
    {
      id: "opening",
      name: "Opening",
      build: (stage) =>
        stats.top.some((film) => film.poster)
          ? wall(stage, { title: openingTitle(stage, stats), films: stats.top })
          : figure(stage, count(stage, stats.films), say(stage, stats.films === 1 ? "film" : "films"), [translateLoose(stage.locale, stats.label)], art),
    },
    {
      id: "watches",
      name: "Watches",
      build: (stage) =>
        figure(stage, count(stage, stats.watches), say(stage, stats.watches === 1 ? "watch" : "watches"), [
          stats.rewatches ? say(stage, stats.rewatches === 1 ? "{n} rewatch among them" : "{n} rewatches among them", { n: count(stage, stats.rewatches) }) : null,
          stats.busiestDay && stats.watches > 6 ? say(stage, "{day} was the usual film night", { day: stats.busiestDay.name }) : null,
          stats.longestStreak > 2 ? say(stage, "Longest run: {n} days in a row", { n: stats.longestStreak }) : null,
        ], art),
    },
    stats.minutes >= 60 && {
      id: "hours",
      name: "Hours",
      build: (stage) =>
        figure(stage, count(stage, Math.round(stats.minutes / 60)), say(stage, "hours watching"), [
          stats.detailed < stats.watches ? say(stage, "Counted from {known} of {total} watches", { known: count(stage, stats.detailed), total: count(stage, stats.watches) }) : null,
        ], stats.top[1]?.poster ?? art),
    },
    stats.average !== null && {
      id: "ratings",
      name: "Ratings",
      build: (stage) => {
        const top = heading(stage, say(stage, "{n} on average", { n: count(stage, stats.average!, 1) }));
        const bars = stats.ratings.map((n, i) => ({ label: formatRating((i + 1) / 2), count: n }));
        return [top, ...columns(stage, bars, top.box.y + top.box.h + 60, "rating"), handle(stage, { x: stage.safe.x, y: stage.safe.y + stage.safe.h - 40, w: stage.safe.w })];
      },
    },
    stats.months.length > 2 && {
      id: "months",
      name: "Months",
      build: (stage) => {
        const top = heading(stage, say(stage, "Month by month"));
        return [top, ...columns(stage, stats.months, top.box.y + top.box.h + 60, "month"), handle(stage, { x: stage.safe.x, y: stage.safe.y + stage.safe.h - 40, w: stage.safe.w })];
      },
    },
    stats.directors.length > 2 && stats.directors[0].count > 1 && rankingSlide("directors", "Directors", "Most watched directors", stats.directors),
    stats.genres.length > 2 && stats.genres[0].count > 1 && rankingSlide("genres", "Genres", "Genres on repeat", stats.genres),
    stats.decades.length > 1 && rankingSlide("decades", "Decades", "Decades visited", stats.decades.slice(0, 5)),
    stats.top.length > 2 && {
      id: "favourites",
      name: "Favourites",
      build: (stage) => rail(stage, { title: say(stage, "Rated highest"), films: stats.top }),
    },
  ];
  return slides.filter((slide) => slide !== false);
}

function rankingSlide(id: string, name: Message, text: Message, rows: Tally[]): RecapSlide {
  return {
    id,
    name,
    build: (stage) => {
      const top = heading(stage, say(stage, text));
      const { safe } = stage;
      return [
        top,
        ...ranking(stage, rows, top.box.y + top.box.h + (isWide(stage) ? 50 : 100), safe.y + safe.h - 60),
        handle(stage, { x: safe.x, y: safe.y + safe.h - 40, w: safe.w }),
      ];
    },
  };
}

export function matchCard(stage: Stage, names: [string, string], result: MatchResult): (Layer | null)[] {
  const { safe, palette } = stage;
  const score = title(stage, `${result.score ?? 0}%`, { x: safe.x, y: safe.y, w: isWide(stage) ? safe.w * 0.55 : safe.w, h: safe.h * 0.36 }, { maxLines: 1, maxSize: 800, color: palette.tint, id: "score", label: "Score" });
  const who = title(stage, joinNames(stage, names), { x: safe.x, y: score.box.y + score.box.h + 50, w: isWide(stage) ? safe.w * 0.55 : safe.w, h: safe.h * 0.14 }, { align: "stagger", maxLines: 2, maxSize: 130 });
  const top = who.box.y + who.box.h + 36;
  const row = (id: string, text: Message, pairs: SharedFilm[], y: number, h: number) => {
    const films = pairs.filter((pair) => pair.film.poster).slice(0, 4);
    if (!films.length) return [];
    const w = Math.min((h - 100) / 1.5, (safe.w - 54) / 4);
    return [
      small(stage, `${id}-title`, "Heading", say(stage, text), { x: safe.x, y, w: safe.w }, { strong: true, size: 36 }),
      ...films.flatMap((pair, i) => {
        const x = safe.x + i * (w + 18);
        return [
          poster(pair.film.poster, { x, y: y + 60, w, h: w * 1.5 }, { id: `${id}-${i}`, radius: 12 }),
          small(stage, `${id}-ratings-${i}`, "Ratings", joinNames(stage, [formatRating(pair.a!), formatRating(pair.b!)]), { x, y: y + 66 + w * 1.5, w }, { size: 28, color: palette.dim }),
        ];
      }),
    ];
  };
  const art = result.agree[0]?.film.poster ?? result.shared[0]?.film.poster ?? null;
  const start = top + 90;
  const half = (safe.y + safe.h - start) / 2;
  return [
    backdrop(art, { x: 0, y: 0, w: stage.w, h: stage.h }, "tinted", { dim: 0.6, fades: [{ edge: "bottom", reach: 0.75, solid: 0.3 }] }),
    score,
    who,
    small(stage, "basis", "Basis", say(stage, "From {n} films you both rated", { n: result.ratedTogether }), { x: safe.x, y: top, w: safe.w }, { color: palette.dim, size: 34 }),
    ...row("agree", "You agree on", result.agree, start, half),
    ...row("clash", "You argue about", result.clash, start + half, half),
  ];
}

