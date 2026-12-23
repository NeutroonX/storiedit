import { strToU8, zipSync } from "fflate";
import sharp from "sharp";
import type { DiaryEntry, FilmDetails } from "@/lib/film/types";

export function entry(patch: Partial<DiaryEntry> = {}): DiaryEntry {
  return {
    id: patch.title ?? "id", title: "Parasite", year: 2019, slug: null, tmdbId: null, tmdbType: null,
    watchedOn: "2026-03-01", rating: 4.5, rewatch: false, liked: false, review: null, poster: "https://a.ltrbxd.com/p.jpg", uri: null,
    ...patch,
  };
}

export function details(patch: Partial<FilmDetails> = {}): FilmDetails {
  return {
    title: "Parasite", year: 2019, slug: "parasite-2019", tmdbId: 496243, tmdbType: "movie",
    poster: "https://a.ltrbxd.com/p.jpg", backdrop: "https://a.ltrbxd.com/b.jpg", tagline: "Act like you own the place.",
    runtime: 133, directors: ["Bong Joon Ho"], genres: ["Thriller"], cast: ["Song Kang-ho", "Lee Sun-kyun"], posters: [], backdrops: [], logos: [], imdbId: null,
    ...patch,
  };
}

const DIARY = `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date
2025-01-05,Parasite,2019,https://boxd.it/a1,5,,,2025-01-04
2025-01-06,"The Good, the Bad and the Ugly",1966,https://boxd.it/a2,4.5,Yes,,2025-01-05
2025-02-10,Spirited Away,2001,https://boxd.it/a3,4,,,2025-02-10
2025-02-11,Mad Max: Fury Road,2015,https://boxd.it/a4,4.5,,,2025-02-11
2025-02-12,Blade Runner 2049,2017,https://boxd.it/a5,3.5,,,2025-02-12
2025-06-20,In the Mood for Love,2000,https://boxd.it/a6,5,,,2025-06-20
2026-01-02,Parasite,2019,https://boxd.it/a7,5,Yes,,2026-01-02
`;

const REVIEWS = `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date
2025-01-05,Parasite,2019,https://boxd.it/r1,5,,"The stairs.
Everyone keeps going down the ""stairs"".",,2025-01-04
`;

export const exportFiles = {
  "diary.csv": DIARY,
  "reviews.csv": REVIEWS,
  "profile.csv": "Date Joined,Username,Given Name\n2020-01-01,sample_member,Sample\n",
  "likes/films.csv": "Date,Name,Year,Letterboxd URI\n2025-02-11,Mad Max: Fury Road,2015,https://boxd.it/f4\n",
};

export const exportZip = () => zipSync(Object.fromEntries(Object.entries(exportFiles).map(([name, text]) => [name, strToU8(text)])));

/** A drawn picture as PNG, since a worker cannot decode SVG. */
export const drawing = (w: number, h: number, shapes: string) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${shapes}</svg>`)).png().toBuffer();
