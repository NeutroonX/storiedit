import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { buildPalette } from "@/lib/card/color";
import { FORMATS, safeArea } from "@/lib/card/format";
import { PLAIN, WATERMARK } from "@/lib/card/style";
import { trailer, wrappedSlides, type Show } from "@/lib/card/templates/wrapped";
import type { Layer, Stage } from "@/lib/card/types";
import { lineUp } from "@/lib/card/walk";
import { libraryFromCsv, readExport } from "@/lib/film/export-zip";
import { filmKey, type DiaryEntry, type FilmDetails } from "@/lib/film/types";
import { wrappedOf, wrappedYear } from "@/lib/film/wrapped";
import { distance } from "@/lib/geo/globe";
import { placeOf } from "@/lib/geo/places";
import { parseFilmPage } from "@/lib/server/letterboxd-parse";
import { details, entry, exportFiles } from "../fixtures";

const watched = (title: string, watchedOn: string, patch: Partial<DiaryEntry> = {}) => entry({ id: `${title} ${watchedOn}`, title, watchedOn, ...patch });

describe("season", () => {
  it.each([
    ["2026-12-24T23:59:59", null],
    ["2026-12-25T00:00:00", 2026],
    ["2026-12-31T23:59:59", 2026],
    ["2027-01-01T00:00:00", 2026],
    ["2027-01-30T23:59:59", 2026],
    ["2027-01-31T00:00:00", null],
    ["2027-07-01T12:00:00", null],
  ])("on %s is about %s", (now, year) => expect(wrappedYear(new Date(now))).toBe(year));
});

describe("export", () => {
  it("gives the name to sign with", () => {
    expect(libraryFromCsv(exportFiles)).toMatchObject({ username: "sample_member", name: "Sample", source: "export" });
    expect(libraryFromCsv({ "diary.csv": exportFiles["diary.csv"] }).name).toBeNull();
  });
  it("is still read after a Mac has unpacked it and it was zipped again", async () => {
    const folder = "letterboxd-sample_member-2026-12-25-05-05-utc";
    const files = Object.entries({ ...exportFiles, "deleted/diary.csv": "Date,Name\n" }).map(([name, text]) => [`${folder}/${name}`, strToU8(text)] as const);
    const zip = zipSync({ ...Object.fromEntries(files), [`__MACOSX/${folder}/._diary.csv`]: strToU8("x") });
    const library = await readExport(new File([zip], "again.zip"));
    expect(library.entries).toHaveLength(7);
    expect(library.username).toBe("sample_member");
  });
});

const TITLES = ["Her", "Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb", "Supercalifragilisticexpialidocious", "Parasite", "Heat", "Dune", "Alien", "Ran"];
const films = TITLES.map((title, i) => watched(title, `2026-${String(i + 2).padStart(2, "0")}-11`, { year: 1960 + i * 8, rating: 1 + i / 2, liked: i > 5, review: i > 4 ? "It is short and it says enough to be quoted." : null }));
const facts = new Map(films.map((film, i): [string, FilmDetails] => [filmKey(film), details({
  title: film.title, year: film.year, poster: `https://a.ltrbxd.com/${i}.jpg`, genres: ["Drama", "Comedy", "Action"].slice(i % 2), directors: ["Agnès Varda"], runtime: 90 + i * 10,
  facts: { countries: ["France", "USA", "Japan"].slice(i % 3), language: i % 2 ? "French" : "English", average: 3.4, ratings: 9000 + i, actors: ["Song Kang-ho"], crew: { writer: ["A B"], cinematography: ["C D"], editor: ["E F"], composer: ["G H"] }, studios: ["Toho"] },
})]));
const tints = new Map(films.map((_, i) => [`https://a.ltrbxd.com/${i}.jpg`, i % 3 ? "#e4572e" : "#1d7fd6"]));
const show = (who: Show["who"] = { name: "Some One", username: "someone" }): Show =>
  ({ w: wrappedOf([...films, watched("Old", "2025-05-05")], 2026, facts)!, tints, line: 0, who, site: "example.com" });

describe("the year in numbers", () => {
  it("counts only its own year, and compares it when the year before is known", () => {
    const { w } = show();
    expect([w.seen.length, w.films.length, w.before]).toEqual([8, 8, 1]);
    expect(w.minutes).toBe(1000);
    expect(w.directors[0]).toMatchObject({ name: "Agnès Varda", count: 8 });
    expect(w.gem).not.toBeNull();
  });
  it("compares with nothing when the diary begins this year", () => expect(wrappedOf(films, 2026, facts)?.before).toBeNull());
  it("is nothing for a year without films", () => expect(wrappedOf(films, 2020, facts)).toBeNull());
});

/** Fixed-width type: every character is half its size wide. */
function stage(): Stage {
  const face = { family: "Test", weight: 700 };
  return {
    w: FORMATS.story.w, h: FORMATS.story.h, format: "story", safe: safeArea("story"), palette: buildPalette("#ff5a46"), type: { width: (text, _face, size) => text.length * size * 0.42, cap: () => 0.72 },
    head: { ...face, caps: true }, body: face, strong: face, faceOf: () => face, handle: null, show: PLAIN.show, rating: "stars", logo: null, words: {}, drawn: false,
  };
}
const drawn = (build: (stage: Stage) => (Layer | null)[]) => build(stage()).filter((layer) => layer !== null);
const words = (layers: Layer[]) => layers.flatMap((layer) => (layer.type === "text" ? layer.lines.map((line) => line.text) : [])).join(" ");

describe("slides", () => {
  const whole = wrappedSlides(show());

  it("all carry the mark and the source, and nothing turns them off", () => {
    expect(whole).toHaveLength(22);
    expect(new Set(whole.map(({ id }) => id)).size).toBe(whole.length);
    for (const slide of whole) {
      const layers = drawn(slide.build);
      const marks = layers.flatMap((layer) => (layer.type === "mark" ? layer.mark : []));
      expect(marks, slide.id).toEqual(["storied", "letterboxd"]);
      expect(layers.find(({ id }) => id === WATERMARK)?.fixed, slide.id).toBe(true);
      expect(words(layers), slide.id).toContain("example.com");
      for (const { box, id } of layers) expect(Object.values(box).every(Number.isFinite), `${slide.id} ${id}`).toBe(true);
    }
  });
  it("name the reader as asked", () => {
    const [intro] = wrappedSlides(show({ name: null, username: "someone" }));
    expect(words(drawn(intro.build))).toContain("@someone");
    expect(words(drawn(wrappedSlides(show({ name: "Some One", username: null }))[0].build))).not.toContain("@");
  });
  it("fit into one story as a film that ends on the site's own card", () => {
    const film = trailer(show(), whole);
    expect(film.reduce((sum, { seconds }) => sum + seconds, 0)).toBeLessThanOrEqual(58);
    expect(film[0].id).toBe("intro");
    expect(film.at(-1)!.id).toBe("closing");
    const last = drawn(film.at(-1)!.build);
    expect(words(last)).toContain("example.com");
    // The renderer adds a small watermark to a card without one.
    expect(last.filter(({ id }) => id === WATERMARK)).toHaveLength(1);
    const order = film.slice(0, -1).map(({ id }) => whole.findIndex((slide) => slide.id === id));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
  it("stand up for a year with a single film nobody looked up", () => {
    const alone: Show = { ...show(), w: wrappedOf([watched("Her", "2026-03-01", { rating: null, poster: null })], 2026, new Map())! };
    const slides = wrappedSlides(alone);
    expect(slides.length).toBeGreaterThan(2);
    for (const slide of [...slides, ...trailer(alone, slides)]) expect(() => drawn(slide.build)).not.toThrow();
  });
});

describe("walking numbers", () => {
  it.each(["7", "27", "365", "1024"])("puts %s inside its area", (figures) => {
    const { size, spots, wide } = lineUp(figures, { w: 900, h: 700 }, "left");
    expect(spots).toHaveLength(figures.length);
    expect(wide).toBeLessThanOrEqual(900.01);
    expect(spots.every((x) => x > 0 && x < 900)).toBe(true);
    expect(size).toBeGreaterThan(0);
  });
});

describe("places", () => {
  it("finds countries by the names film pages use", () => {
    expect(["USA", "UK", "South Korea", "Türkiye", "Côte d’Ivoire", "USSR"].map((name) => placeOf(name)?.code)).toEqual(["US", "GB", "KR", "TR", "CI", "RU"]);
    expect(placeOf("Atlantis")).toBeNull();
  });
  it("measures as the crow flies", () => {
    const [paris, tokyo] = [{ lat: 48.86, lon: 2.35 }, { lat: 35.68, lon: 139.69 }];
    expect(distance([paris, tokyo])).toBeGreaterThan(9600);
    expect(distance([paris, tokyo])).toBeLessThan(9800);
  });
});

describe("film page", () => {
  it("adds who made it, where, and what everyone thinks of it", () => {
    const page = `<meta property="og:title" content="Heat (1995)"><a href="/writer/michael-mann/" class="x">Michael Mann</a><a href="/composer/elliot-goldenthal/">Elliot Goldenthal</a><a href="/films/language/english/">English</a>
<script type="application/ld+json">{"countryOfOrigin":[{"name":"USA"}],"productionCompany":[{"name":"Regency"}],"aggregateRating":{"ratingValue":4.2,"ratingCount":812000}}</script>`;
    expect(parseFilmPage("heat", page)?.facts).toMatchObject({ countries: ["USA"], language: "English", average: 4.2, ratings: 812000, studios: ["Regency"], crew: { writer: ["Michael Mann"], composer: ["Elliot Goldenthal"], editor: [] } });
  });
});
