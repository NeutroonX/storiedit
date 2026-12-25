import { stillOf, type Group, type Seen } from "@/lib/film/wrapped";
import { t } from "@/lib/words";
import type { Layer } from "../../types";
import { small, title } from "../parts";
import { base, count, EDGE, films, foot, opening, still, walkers, type Show, type WrappedSlide } from "./parts";

/** A film to stand for each group, none of them twice while there are others. */
function faces(groups: Group[]): Seen[] {
  const used = new Set<Seen>();
  return groups.map(({ films: all }) => {
    const film = all.find((one) => !used.has(one) && stillOf(one)) ?? all[0];
    used.add(film);
    return film;
  });
}

/** A band for each genre, the taller the more films it had. */
export function genres({ w }: Show): WrappedSlide | null {
  const rows = w.genres.slice(0, 5);
  if (rows.length < 3 || rows[0].count < 2) return null;
  const shown = faces(rows);
  return {
    id: "genres",
    name: "Genres",
    says: rows.map((row) => `${row.name}: ${films(row.count)}`).join(". "),
    lit: shown[0],
    seconds: 5.5,
    build(stage) {
      const { safe, palette } = stage;
      const top = opening(stage, t("Your genres"), t("{genre} ran your year", { genre: rows[0].name }));
      const [gap, least] = [16, 132];
      const start = top.end + 48;
      const room = base(stage) - start - gap * (rows.length - 1);
      const total = rows.reduce((sum, row) => sum + row.count, 0);
      let y = start;
      const bands = rows.flatMap((row, i): (Layer | null)[] => {
        const box = { x: EDGE, y, w: stage.w - EDGE * 2, h: least + (room - least * rows.length) * (row.count / total) };
        y += box.h + gap;
        const at = 0.3 + i * 0.16;
        const name = title(stage, row.name, { x: safe.x + 6, y: 0, w: safe.w * 0.68, h: Math.min(150, box.h * 0.4) }, { maxLines: 1, maxSize: 190, color: i ? palette.ink : palette.tint, id: `genre-${i}`, label: "Genre" });
        const base = foot({ box }) - 34;
        const number = title(stage, count(row.count), { x: safe.x, y: 0, w: safe.w - 6, h: name.box.h }, { maxLines: 1, maxSize: name.size, align: "right", color: i ? palette.ink : palette.tint, id: `count-${i}`, label: "Count" });
        return [
          still(`band-${i}`, shown[i], box, { radius: 44, crop: { x: 0.5, y: 0.3, zoom: 1 }, fades: [{ edge: "bottom", reach: 1, solid: 0.06 }], enter: i % 2 ? "right" : "left", at, takes: 0.8 }),
          { ...name, box: { ...name.box, y: base - name.box.h }, at: at + 0.35 },
          { ...number, box: { ...number.box, y: base - number.box.h }, at: at + 0.35 },
        ];
      });
      return [...top.layers, ...bands];
    },
  };
}

/** The years of the oldest and the newest film, each walking through its own film. */
export function travel({ w }: Show): WrappedSlide | null {
  const { oldest, newest } = w;
  if (!oldest || !newest) return null;
  const apart = newest.entry.year! - oldest.entry.year!;
  if (apart < 5) return null;
  const decade = t("The {decade} most of all, with {films}", { decade: w.decades[0].name, films: films(w.decades[0].count) });
  return {
    id: "travel",
    name: "Time travel",
    says: `${t("{n} years of cinema, from {a} to {b}", { n: apart, a: `${oldest.entry.title} (${oldest.entry.year})`, b: `${newest.entry.title} (${newest.entry.year})` })}. ${decade}`,
    lit: oldest,
    seconds: 6,
    build(stage) {
      const { safe, palette } = stage;
      const top = opening(stage, t("Time travel"), t("{n} years of cinema", { n: apart }), { h: 0.085, lines: 1 });
      const start = top.end + 48;
      const [words, gap] = [62, 30];
      const h = (base(stage) - 74 - start - gap) / 2 - words;
      const half = (seen: Seen, label: string, i: number): (Layer | null)[] => {
        const box = { x: EDGE, y: start + i * (h + words + gap), w: stage.w - EDGE * 2, h };
        const at = 0.2 + i * 0.7;
        return [
          still(`still-${i}`, seen, box, { radius: 44, dim: 0.55, crop: { x: 0.5, y: 0.3, zoom: 1 }, fades: [{ edge: "bottom", reach: 0.7, solid: 0.1 }], enter: i ? "right" : "left", at, takes: 0.9 }),
          walkers(stage, `year-${i}`, String(seen.entry.year), { ...box, y: box.y + 40, h: h - 46 }, { pad: 70, enter: "fade", at, takes: 0.2, enters: at + 0.3, from: box.w * 0.96 }),
          { ...small(stage, `film-${i}`, "Film", `${label}: ${seen.entry.title}`, { x: safe.x, y: foot({ box }) + 14, w: safe.w }, { size: 32 })!, at: at + 0.6 },
        ];
      };
      return [
        ...top.layers,
        ...half(oldest, t("Your oldest"), 0),
        ...half(newest, t("Your newest"), 1),
        small(stage, "decade", "Decade", decade, { x: safe.x, y: base(stage) - 46, w: safe.w }, { size: 32, color: palette.dim }),
      ];
    },
  };
}
