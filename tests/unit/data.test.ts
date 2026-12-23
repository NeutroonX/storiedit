import { XMLParser } from "fast-xml-parser";
import { describe, expect, it } from "vitest";
import { excerpt } from "@/lib/film/excerpt";
import { ImportError, libraryFromCsv, parseCsv, readExport } from "@/lib/film/export-zip";
import { compareTaste } from "@/lib/film/match";
import { slugify } from "@/lib/film/slug";
import { longestStreak, periodsOf, recapOf } from "@/lib/film/stats";
import { filmKey } from "@/lib/film/types";
import { decodeEntities, parseFeed, parseFilmPage } from "@/lib/server/letterboxd-parse";
import { details, entry, exportFiles, exportZip } from "../fixtures";

const parse = (xml: string) => parseFeed(new XMLParser({ ignoreAttributes: false, parseTagValue: false, isArray: (name) => name === "item" }).parse(xml));

const item = (guid: string, body: string, extra = "") => `<item><guid isPermaLink="false">${guid}</guid><link>https://letterboxd.com/someone/film/parasite-2019/</link>
<letterboxd:watchedDate>2026-01-02</letterboxd:watchedDate><letterboxd:rewatch>Yes</letterboxd:rewatch><letterboxd:filmTitle>1917 &amp;amp; Co</letterboxd:filmTitle>
<letterboxd:filmYear>2019</letterboxd:filmYear><letterboxd:memberRating>4.5</letterboxd:memberRating><letterboxd:memberLike>Yes</letterboxd:memberLike>${extra}
<description><![CDATA[ <p><img src="https://a.ltrbxd.com/p.jpg?v=1"/></p> ${body} ]]></description></item>`;

describe("feed", () => {
  it("reads a review and skips lists", () => {
    const xml = `<rss><channel>${item("letterboxd-review-1", "<p>One &amp; two.</p> <p>Three.</p>", "<tmdb:movieId>496243</tmdb:movieId>")}<item><guid>letterboxd-list-9</guid><title>Best of</title></item></channel></rss>`;
    const [film, ...rest] = parse(xml);
    expect(rest).toHaveLength(0);
    expect(film).toMatchObject({
      slug: "parasite-2019", year: 2019, rating: 4.5, rewatch: true, liked: true, tmdbId: 496243, tmdbType: "movie",
      review: "One & two.\n\nThree.", poster: "https://a.ltrbxd.com/p.jpg?v=1",
    });
  });

  it("does not mistake the generated watch line for a review", () => {
    expect(parse(`<rss><channel>${item("letterboxd-watch-1", "<p>Watched on Friday.</p>")}</channel></rss>`)[0].review).toBeNull();
  });

  it("treats an empty feed as no films", () => {
    expect(parse("<rss><channel><title>x</title></channel></rss>")).toEqual([]);
  });

  it("decodes entities once and leaves unknown ones alone", () => {
    expect(decodeEntities("Amélie&#039;s &quot;&#x4e2d;&quot; &bogus; &amp;lt;")).toBe("Amélie's \"中\" &bogus; &lt;");
  });
});

describe("film page", () => {
  const page = `<meta property="og:title" content="Dune: Part Two (2024)"><meta property="og:image" content="https://a.ltrbxd.com/resized/sm/upload/x.jpg">
<body data-tmdb-id="693134" data-tmdb-type="movie"><script type="application/ld+json">
/* <![CDATA[ */
{"image":"https://a.ltrbxd.com/resized/film-poster/x.jpg","director":[{"name":"Denis Villeneuve"}],"duration":"PT2H47M","genre":["Drama"],"actor":[{"name":"Zendaya"}]}
/* ]]> */
</script>`;

  it("collects title, credits and art", () => {
    expect(parseFilmPage("dune-part-two", page)).toMatchObject({ title: "Dune: Part Two", year: 2024, runtime: 167, tmdbId: 693134, directors: ["Denis Villeneuve"], genres: ["Drama"] });
  });

  it("returns null for a page that is not a film", () => {
    expect(parseFilmPage("x", "<html></html>")).toBeNull();
  });
});

describe("export", () => {
  it("parses quoted commas, line breaks and doubled quotes", () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi""\nthere"\r\n')).toEqual([{ a: "x, y", b: 'say "hi"\nthere' }]);
  });

  it("joins the diary with reviews and likes", async () => {
    const library = await readExport(new File([exportZip()], "export.zip"));
    expect(library).toMatchObject({ username: "sample_member", source: "export" });
    expect(library.entries).toHaveLength(7);
    expect(library.entries[0].watchedOn).toBe("2026-01-02");
    const first = library.entries.find((film) => film.id.endsWith("a1"));
    expect(first?.review).toContain('"stairs"');
    // The rewatch a year later was never reviewed.
    expect(library.entries[0].review).toBeNull();
    expect(library.entries.filter((film) => film.liked).map((film) => film.title)).toEqual(["Mad Max: Fury Road"]);
  });

  it("explains a file that is not an export", async () => {
    expect(() => libraryFromCsv({})).toThrow(ImportError);
    await expect(readExport(new File(["nope"], "x.zip"))).rejects.toThrow("could not be opened");
  });
});

describe("stats", () => {
  const { entries } = libraryFromCsv(exportFiles);
  const year = periodsOf(entries, "2026-01-10").find((period) => period.label === "2025")!;

  it("counts one year without leaking into the next", () => {
    const stats = recapOf(entries, year, new Map(), "en");
    expect(stats).toMatchObject({ watches: 6, films: 6, rewatches: 1, longestStreak: 3, minutes: 0 });
    expect(stats.average).toBeCloseTo(26.5 / 6);
    expect(stats.ratings.reduce((a, b) => a + b)).toBe(6);
    expect(stats.months).toHaveLength(12);
    expect(stats.months[1]).toEqual({ label: "Feb", count: 3 });
    expect(stats.top.slice(0, 2).map((film) => film.title)).toEqual(["In the Mood for Love", "Parasite"]);
  });

  it("reports how many watches the detailed figures cover", () => {
    const known = new Map([[filmKey(entries.find((film) => film.id.endsWith("a1"))!), details()]]);
    expect(recapOf(entries, year, known, "en")).toMatchObject({ detailed: 1, minutes: 133, directors: [{ name: "Bong Joon Ho", count: 1 }] });
  });

  it("measures streaks across a month end and ignores double features", () => {
    expect(longestStreak(["2026-02-28", "2026-03-01", "2026-03-01", "2026-03-02", "2026-03-05"])).toBe(3);
    expect(longestStreak([])).toBe(0);
  });
});

describe("match", () => {
  const films = ["A", "B", "C"].map((title) => entry({ id: title, title, year: 2000, rating: 4 }));

  it("scores identical ratings 100 and opposite ones 0", () => {
    expect(compareTaste(films, films).score).toBe(100);
    const low = films.map((film) => ({ ...film, rating: 0.5 }));
    const high = films.map((film) => ({ ...film, rating: 5 }));
    expect(compareTaste(low, high)).toMatchObject({ score: 0, agree: [] });
  });

  it("gives no score below three films rated by both", () => {
    expect(compareTaste(films.slice(0, 2), films)).toMatchObject({ score: null, ratedTogether: 2 });
  });

  it("matches a feed entry with an export entry of the same film", () => {
    const feed = [entry({ tmdbId: 1, tmdbType: "movie" })];
    expect(compareTaste(feed, [entry()]).shared).toHaveLength(1);
  });
});

describe("text helpers", () => {
  it("builds the slugs film pages use", () => {
    expect(slugify("Amélie")).toBe("amelie");
    expect(slugify("Dr. Strangelove, or: What’s Up & Down")).toBe("dr-strangelove-or-whats-up-and-down");
  });

  it("keeps short reviews whole and cuts long ones at a sentence", () => {
    expect(excerpt("Short.")).toBe("Short.");
    expect(excerpt(`${"Word ".repeat(30)}end. ${"More ".repeat(40)}end.`)).toBe(`${"Word ".repeat(30)}end.`);
    expect(excerpt("word ".repeat(200))!.length).toBeLessThan(230);
  });
});
