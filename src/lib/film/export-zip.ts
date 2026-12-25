import { strFromU8, unzip, type Unzipped } from "fflate";
import type { DiaryEntry, Library } from "./types";

export class ImportError extends Error {}

/** RFC 4180: quoted fields may hold commas, line breaks and doubled quotes. */
export function parseCsv(source: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const text = source.replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') field += text[++i];
      else quoted = false;
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field || row.length) rows.push([...row, field.replace(/\r$/, "")]);

  const [header = [], ...body] = rows;
  return body
    .filter((cells) => cells.some(Boolean))
    .map((cells) => Object.fromEntries(header.map((name, i) => [name, cells[i] ?? ""])));
}

const WANTED = new Set(["diary.csv", "reviews.csv", "profile.csv", "likes/films.csv"]);
/** Safari on a Mac unpacks the download by itself. Zipped again, everything lies in a folder named after the export. */
const inside = (name: string) => name.replace(/^letterboxd-[^/]+\//, "");

function open(bytes: Uint8Array): Promise<Unzipped> {
  return new Promise((resolve, reject) => {
    unzip(bytes, { filter: (file) => WANTED.has(inside(file.name)) }, (error, files) => (error ? reject(error) : resolve(files)));
  });
}

const isoDate = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null);

export function libraryFromCsv(files: Partial<Record<string, string>>): Library {
  if (!files["diary.csv"]) {
    throw new ImportError("There is no diary.csv in this file. Use the ZIP from Letterboxd settings, under Data.");
  }
  const table = (name: string) => parseCsv(files[name] ?? "");
  const film = (row: Record<string, string>) => `${row.Name}:${row.Year}`;
  const liked = new Set(table("likes/films.csv").map(film));
  // A review and its diary entry are separate rows with separate links; film and day tie them together.
  const reviews = new Map(table("reviews.csv").map((row) => [`${film(row)}:${row["Watched Date"]}`, row.Review]));

  const entries = table("diary.csv").map((row, i): DiaryEntry => ({
    id: row["Letterboxd URI"] || `row-${i}`,
    title: row.Name,
    year: Number(row.Year) || null,
    slug: null,
    tmdbId: null,
    tmdbType: null,
    watchedOn: isoDate(row["Watched Date"]) ?? isoDate(row.Date),
    rating: Number(row.Rating) || null,
    rewatch: row.Rewatch === "Yes",
    liked: liked.has(film(row)),
    review: reviews.get(`${film(row)}:${row["Watched Date"]}`)?.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim() || null,
    poster: null,
    uri: row["Letterboxd URI"] || null,
  }));

  const [profile] = table("profile.csv");
  return {
    username: profile?.Username ?? "",
    name: [profile?.["Given Name"], profile?.["Family Name"]].filter(Boolean).join(" ").trim() || null,
    source: "export",
    entries: entries.filter((entry) => entry.title).sort((a, b) => (b.watchedOn ?? "").localeCompare(a.watchedOn ?? "")),
  };
}

export async function readExport(file: File): Promise<Library> {
  let files: Unzipped;
  try {
    files = await open(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new ImportError("This file could not be opened as a ZIP.");
  }
  return libraryFromCsv(Object.fromEntries(Object.entries(files).map(([name, data]) => [inside(name), strFromU8(data)])));
}
