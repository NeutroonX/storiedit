import type { CrewRole } from "@/lib/film/types";
import { posterOf, stillOf, type Group, type Seen } from "@/lib/film/wrapped";
import { t } from "@/lib/words";
import { tone } from "../../made/pen";
import type { Layer } from "../../types";
import { block, formatRuntime, small, stack, title, turned } from "../parts";
import { base, count, cover, FIGURES, figures, films, foot, full, onPicture, opening, roof, shade, still, timed, type Show, type WrappedSlide } from "./parts";

const together = (all: Seen[]) => all.reduce((sum, { details }) => sum + (details?.runtime ?? 0), 0);

/** The director of most films, with a hand of their posters. */
export function director({ w }: Show): WrappedSlide | null {
  const [first] = w.directors;
  if (!first || first.count < 2) return null;
  const shown = first.films.filter(posterOf).slice(0, 5);
  const rated = first.films.flatMap(({ entry }) => entry.rating ?? []);
  const spent = together(first.films);
  const facts = [
    { value: count(first.count), label: t("films this year") },
    spent ? { value: formatRuntime(spent), label: t("of their work") } : null,
    rated.length ? { value: count(rated.reduce((a, b) => a + b, 0) / rated.length, 1), label: t("your average") } : null,
  ];
  return {
    id: "director",
    name: "Director",
    says: [t("Director of the year: {name}", { name: first.name }), ...facts.flatMap((fact) => (fact ? `${fact.value} ${fact.label}` : []))].join(". "),
    lit: first.films[0],
    seconds: 5.5,
    build(stage) {
      const { palette } = stage;
      const top = opening(stage, t("Director of the year"), first.name, { h: 0.215, size: 420 });
      const floor = base(stage) - FIGURES - 74;
      const start = top.end + 84;
      const few = shown.length < 3;
      const h = Math.min(few ? 720 : 760, floor - start);
      const box = { x: (stage.w - h / 1.5) / 2, y: start + (floor - start - h) / 2, w: h / 1.5, h };
      const pivot = { x: stage.w / 2, y: box.y + h / 2 + (few ? 1900 : 1400) };
      const step = few ? 13.4 : Math.min(16, 25 / (shown.length - 1));
      // From the middle of the hand outwards, so that the best rated film lies in the middle and on top.
      const slots = shown.map((_, i) => i - (shown.length - 1) / 2).sort((one, other) => Math.abs(one) - Math.abs(other));
      return [
        still("art", first.films[0], full(stage), { fixed: true, treatment: "soft", dim: 0.45, fades: [{ edge: "bottom", reach: 0.5, solid: 0.1 }] }),
        ...roof(stage),
        ...top.layers,
        ...shown.map((film, i) => {
          const [layer] = turned([cover(film, box, { id: `poster-${i}`, radius: 26, shadow: true })], slots[i] * step, pivot);
          return timed(layer, { at: 0.7 + (shown.length - i) * 0.14, takes: 0.8 });
        }).reverse(),
        ...figures(stage, facts, 1.4).map((layer) => (layer.type === "text" && layer.color === palette.dim ? { ...layer, color: palette.ink, alpha: 0.75 } : layer)),
      ];
    },
  };
}

/** A strip of film running past, with the name set up its side. */
export function actor({ w }: Show): WrappedSlide | null {
  const [star] = w.actors;
  if (!star || star.count < 2) return null;
  const shown = star.films.filter(stillOf);
  if (!shown.length) return null;
  return {
    id: "actor",
    name: "Actor",
    says: t("The actor you saw most: {name}, in {films}: {list}", { name: star.name, films: films(star.count), list: star.films.map(({ entry }) => entry.title).join(", ") }),
    lit: star.films[0],
    seconds: 6,
    build(stage) {
      const { safe, palette } = stage;
      const [angle, wide] = [5, 640];
      const frame = { w: 486, h: 364 };
      const pitch = frame.h + 68;
      const middle = { x: stage.w - 316, y: stage.h / 2 };
      const many = Math.ceil((stage.h * 1.35) / pitch);
      const tall = many * pitch;
      const [left, head] = [middle.x - wide / 2, middle.y - tall / 2];
      const film = tone(palette.tint, 0.25, 0.5);
      const holes = Math.floor(tall / 72);
      const strip: (Layer | null)[] = [
        block("strip", { x: left, y: head, w: wide, h: tall }, film, { label: "Film strip" }),
        ...Array.from({ length: holes * 2 }, (_, i) => block(`hole-${i}`, { x: i % 2 ? left + wide - 56 : left + 20, y: head + Math.floor(i / 2) * (tall / holes) + 12, w: 36, h: 48 }, palette.ground, { radius: 10, label: "Hole" })),
        ...Array.from({ length: many }, (_, i) => {
          const seen = shown[i % shown.length];
          const box = { x: middle.x - frame.w / 2, y: head + i * pitch + 6, ...frame };
          return [
            still(`frame-${i}`, seen, box, { radius: 16, crop: { x: 0.5, y: 0.3, zoom: 1 } }),
            small(stage, `film-${i}`, "Film", seen.entry.title, { x: box.x + 4, y: foot({ box }) + 8, w: box.w - 8 }, { size: 27, strong: true, color: tone(palette.tint, 0.82, 0.7) }),
          ];
        }).flat(),
      ];
      const length = base(stage) - 96 - 60 - (safe.y + 80);
      const name = title(stage, star.name, { x: 0, y: 0, w: length, h: 320 }, { maxLines: 2, maxSize: 620, id: "name", label: "Name", color: palette.tint });
      const [cx, cy] = [safe.x + name.box.h / 2, safe.y + 80 + length / 2];
      return [
        ...turned(strip, angle, middle).map((layer) => layer && { ...layer, enter: "fade" as const, at: 0.1, takes: 0.7, drift: { y: -pitch * 0.9 } }),
        ...shade(stage, 0.8, 0.94),
        ...roof(stage),
        onPicture(stage, "kicker", t("You saw them most"), safe),
        { ...name, box: { ...name.box, x: cx - length / 2, y: cy - name.box.h / 2 }, rotate: -90, enter: "left", at: 0.4, takes: 0.9 },
        title(stage, films(star.count), { x: safe.x, y: base(stage) - 96, w: 380, h: 96 }, { maxLines: 1, maxSize: 130, id: "count", label: "Count" }),
      ];
    },
  };
}

const ROLES: [CrewRole, string][] = [["composer", "Music"], ["cinematography", "Camera"], ["writer", "Script"], ["editor", "Editing"]];

/** Those behind the camera who came back most, each beside their films. */
export function crew({ w }: Show): WrappedSlide | null {
  const known = w.directors[0];
  // Many direct what they write, and crews move from film to film together. Of equals, those come first whose films are not here yet.
  const names = new Set(known ? [known.name] : []);
  const shown = new Set<Seen>(known?.films);
  const fresh = (group: Group) => group.films.filter((film) => !shown.has(film)).length;
  const pick = (all: Group[]): Group | undefined => {
    const [found] = all.filter((one) => one.count > 1 && !names.has(one.name)).sort((a, b) => b.count - a.count || fresh(b) - fresh(a));
    if (!found) return;
    names.add(found.name);
    found.films.forEach((film) => shown.add(film));
    return found;
  };
  const people = ROLES.flatMap(([role, name]) => {
    const group = pick(w.crew[role]);
    return group ? [{ role: name, group }] : [];
  });
  const studio = w.studios[0]?.count > 1 ? [{ role: "Studio", group: w.studios[0] }] : [];
  const rows = [...people.slice(0, 4 - studio.length), ...studio];
  if (rows.length < 3) return null;
  return {
    id: "crew",
    name: "Behind the camera",
    says: rows.map(({ role, group }) => `${t(role)}: ${group.name}, ${group.films.map(({ entry }) => entry.title).join(", ")}`).join(". "),
    lit: rows[0].group.films[0],
    seconds: 6,
    build(stage) {
      const { safe, palette } = stage;
      const top = opening(stage, t("Behind the camera"), t("They kept coming back"), { h: 0.12 });
      const start = top.end + 50;
      const pitch = (base(stage) + 8 - start) / rows.length;
      const h = pitch - 48;
      const tw = h / 1.5;
      return [
        ...top.layers,
        ...rows.flatMap(({ role, group }, i): (Layer | null)[] => {
          const y = start + i * pitch;
          const hand = group.films.filter(posterOf).slice(0, 3);
          const shift = Math.min(tw + 14, 366 / Math.max(1, hand.length));
          const left = safe.x + safe.w - tw - shift * (hand.length - 1);
          const at = 0.4 + i * 0.22;
          const text = { x: safe.x, w: left - safe.x - 36 };
          return [
            block(`rule-${i}`, { x: safe.x, y, w: safe.w, h: 2 }, palette.ink, { alpha: 0.2, label: "Line", grows: "right", at }),
            ...stack([
              [small(stage, `role-${i}`, "Role", t(role), { ...text, y: 0 }, { size: 28, strong: true, color: palette.tint }), 0],
              [title(stage, group.name, { ...text, y: 0, h: Math.min(130, h * 0.55) }, { maxLines: 2, maxSize: 112, id: `name-${i}`, label: "Name" }), 14],
              [small(stage, `films-${i}`, "Films", films(group.count), { ...text, y: 0 }, { size: 28, color: palette.dim }), 16],
            ], { top: y + 26 }).map((layer) => ({ ...layer, at: at + 0.15 })),
            ...hand.map((film, n) => {
              const place = { x: left + n * shift, y: y + 24, w: tw, h };
              return timed(cover(film, place, { id: `poster-${i}-${n}`, radius: 16, shadow: shift < tw }), { enter: "right", at: at + 0.1 + n * 0.1, takes: 0.8 });
            }),
          ];
        }),
      ];
    },
  };
}
