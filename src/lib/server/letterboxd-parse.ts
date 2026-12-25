import type { CrewRole, DiaryEntry, FilmDetails, MediaType } from "@/lib/film/types";

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  hellip: "…", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] !== "#") return ENTITIES[body.toLowerCase()] ?? match;
    const code = /^#x/i.test(body) ? parseInt(body.slice(2), 16) : Number(body.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

function toPlainText(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>\s*<p>/gi, "\n\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t]+/g, " ")
    .trim();
}

type FeedItem = Record<string, unknown>;

function text(item: FeedItem, key: string): string | null {
  const value = item[key];
  return typeof value === "string" && value !== "" ? value : null;
}

function parseItem(item: FeedItem): DiaryEntry | null {
  const title = text(item, "letterboxd:filmTitle");
  if (!title) return null; // Lists share the feed but are not films.

  const guid = item.guid;
  const id = typeof guid === "string" ? guid : String((guid as FeedItem | undefined)?.["#text"] ?? title);
  const html = text(item, "description") ?? "";
  const movieId = text(item, "tmdb:movieId");
  const tvId = text(item, "tmdb:tvId");
  const rating = text(item, "letterboxd:memberRating");
  const year = text(item, "letterboxd:filmYear");

  // Entries without a review carry a generated "Watched on …" line instead.
  const body = toPlainText(html.replace(/<p>\s*<img[^>]*>\s*<\/p>/i, ""));
  const review = id.includes("-review-") ? body.replace(/^This review may contain spoilers\.\s*/i, "") : "";

  return {
    id,
    title: decodeEntities(title),
    year: year ? Number(year) : null,
    slug: /\/film\/([a-z0-9-]+)/.exec(text(item, "link") ?? "")?.[1] ?? null,
    tmdbId: Number(movieId ?? tvId) || null,
    tmdbType: movieId ? "movie" : tvId ? "tv" : null,
    watchedOn: text(item, "letterboxd:watchedDate"),
    rating: rating ? Number(rating) : null,
    rewatch: text(item, "letterboxd:rewatch") === "Yes",
    liked: text(item, "letterboxd:memberLike") === "Yes",
    review: review || null,
    poster: /<img[^>]+src="([^"]+)"/.exec(html)?.[1] ?? null,
    uri: null,
  };
}

export function parseFeed(document: unknown): DiaryEntry[] {
  const items = (document as { rss?: { channel?: { item?: FeedItem[] } } }).rss?.channel?.item ?? [];
  return items
    .map(parseItem)
    .filter((entry) => entry !== null)
    .sort((a, b) => (b.watchedOn ?? "").localeCompare(a.watchedOn ?? ""));
}

interface FilmSchema {
  name?: string;
  image?: string;
  duration?: string;
  genre?: string[];
  director?: { name: string }[];
  actor?: { name: string }[];
  countryOfOrigin?: { name: string }[];
  productionCompany?: { name: string }[];
  aggregateRating?: { ratingValue?: number; ratingCount?: number };
}

/** How far down the billing a name still counts as one of the film's actors. */
const BILLED = 16;

export function parseFilmPage(slug: string, html: string): FilmDetails | null {
  const meta = (property: string) => {
    const content = new RegExp(`<meta (?:property|name)="${property}" content="([^"]*)"`).exec(html)?.[1];
    return content ? decodeEntities(content) : null;
  };
  const heading = /^(.*?)(?: \((\d{4})\))?$/.exec(meta("og:title") ?? "");
  if (!heading?.[1]) return null;

  const block = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "{}";
  let schema: FilmSchema = {};
  try {
    schema = JSON.parse(block.replace(/\/\*[\s\S]*?\*\//g, "")) as FilmSchema;
  } catch {
    // The page still has a usable title and even without the schema block.
  }

  const iso = /^PT(?:(\d+)H)?(?:(\d+)M)?$/.exec(schema.duration ?? "");
  const tagline = /<h4 class="tagline">([^<]+)</.exec(html)?.[1];
  const tmdbType = /data-tmdb-type="(movie|tv)"/.exec(html)?.[1] as MediaType | undefined;
  const still = meta("og:image");
  // Films without a still fall back to the site's own artwork, which is no use on a card.
  const backdrop = still?.includes("/resized/") && !still.includes("film-poster") ? still : null;
  const poster = schema.image ?? null;
  const crew = (role: CrewRole) => [...new Set([...html.matchAll(new RegExp(`href="/${role}/[^"]+"[^>]*>([^<]+)<`, "g"))].map((match) => decodeEntities(match[1]).trim()))];

  return {
    slug,
    title: heading[1],
    year: heading[2] ? Number(heading[2]) : null,
    tmdbId: Number(/data-tmdb-id="(\d+)"/.exec(html)?.[1]) || null,
    tmdbType: tmdbType ?? null,
    poster,
    backdrop,
    tagline: tagline ? decodeEntities(tagline).trim() : null,
    runtime: iso ? Number(iso[1] ?? 0) * 60 + Number(iso[2] ?? 0) || null : null,
    directors: schema.director?.map((person) => person.name) ?? [],
    genres: schema.genre ?? [],
    cast: schema.actor?.slice(0, 6).map((person) => person.name) ?? [],
    posters: poster ? [poster] : [],
    backdrops: backdrop ? [backdrop] : [],
    logos: [],
    imdbId: /imdb\.com\/title\/(tt\d+)/.exec(html)?.[1] ?? null,
    facts: {
      countries: schema.countryOfOrigin?.map((country) => country.name) ?? [],
      // The main language is listed before any others that are spoken.
      language: /href="\/films\/language\/[^"]+"[^>]*>\s*([^<]+?)\s*</.exec(html)?.[1] ?? null,
      average: schema.aggregateRating?.ratingValue ?? null,
      ratings: schema.aggregateRating?.ratingCount ?? null,
      actors: schema.actor?.slice(0, BILLED).map((person) => person.name) ?? [],
      crew: { writer: crew("writer"), cinematography: crew("cinematography"), editor: crew("editor"), composer: crew("composer") },
      studios: schema.productionCompany?.map((studio) => studio.name) ?? [],
    },
  };
}
