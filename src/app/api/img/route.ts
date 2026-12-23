import sharp from "sharp";
import { errorResponse, fetchUpstream, UpstreamError } from "@/lib/server/http";

/**
 * Artwork at the size a place needs, as WebP. It comes from this address so
 * that a canvas may read it, and so that a phone never downloads a print-size poster.
 */
const HOSTS = new Set(["a.ltrbxd.com", "image.tmdb.org", "images.metahub.space"]);
const SIZES = new Set([96, 240, 480, 960, 1440, 2160]);
const MAX_BYTES = 12 * 1024 * 1024;
const HEADERS = {
  "content-type": "image/webp",
  "cache-control": "public, max-age=2592000, s-maxage=2592000, immutable",
  "x-content-type-options": "nosniff",
};

/** Finished pictures, most recently used last. */
const kept = new Map<string, Uint8Array<ArrayBuffer>>();
const ROOM = 48 * 1024 * 1024;
let held = 0;

function keep(key: string, bytes: Uint8Array<ArrayBuffer>) {
  held += bytes.length - (kept.get(key)?.length ?? 0);
  kept.set(key, bytes);
  for (const [old, { length }] of kept) {
    if (held <= ROOM) break;
    kept.delete(old);
    held -= length;
  }
}

/** Originals on their way or just arrived. One film asks for the same picture in several sizes at once. */
const originals = new Map<string, Promise<ArrayBuffer>>();
const KEEP_ORIGINAL_MS = 20_000;

class NotAPicture extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

async function download(url: string): Promise<ArrayBuffer> {
  const ask = () => fetchUpstream(url, { redirect: "error" });
  // Hosts drop the odd request. One that ran out of time is not asked again, since someone is waiting.
  const res = await ask().catch((error) => {
    if (error instanceof UpstreamError && error.status >= 500 && error.status !== 504) return ask();
    throw error;
  });
  if (!/^image\/(jpeg|png|webp|avif)/.test(res.headers.get("content-type") ?? "")) throw new NotAPicture(415, "That address is not an image.");
  if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) throw new NotAPicture(413, "That image is too large.");
  // The header can be missing or wrong, so what arrives is counted as well.
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  const reader = res.body?.getReader();
  for (let next = await reader?.read(); next && !next.done; next = await reader?.read()) {
    const part = next.value;
    size += part.length;
    if (size > MAX_BYTES) {
      void reader?.cancel();
      throw new NotAPicture(413, "That image is too large.");
    }
    parts.push(part);
  }
  return new Blob(parts).arrayBuffer();
}

function originalOf(url: string): Promise<ArrayBuffer> {
  const known = originals.get(url);
  if (known) return known;
  const original = download(url);
  originals.set(url, original);
  original.then(() => setTimeout(() => originals.delete(url), KEEP_ORIGINAL_MS), () => originals.delete(url));
  return original;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const raw = params.get("u") ?? "";
  const size = Number(params.get("s"));
  const soft = params.has("soft");
  if (!URL.canParse(raw) || !SIZES.has(size)) return errorResponse("Missing image address.", 400);
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.port || !HOSTS.has(url.hostname)) {
    return errorResponse("That image host is not allowed.", 403);
  }

  const key = `${size}|${soft}|${url.href}`;
  const known = kept.get(key);
  if (known) {
    kept.delete(key);
    kept.set(key, known);
    return new Response(known, { headers: HEADERS });
  }

  try {
    const picture = sharp(await originalOf(url.href), { limitInputPixels: 40_000_000 }).resize(size, size, { fit: "inside", withoutEnlargement: true });
    // A blurred thumbnail stretched over the screen looks the same as blurring there, and costs the phone nothing.
    const output = await (soft ? picture.blur(size / 24) : picture).webp({ quality: soft ? 70 : 84 }).toBuffer();
    const bytes = new Uint8Array(output);
    keep(key, bytes);
    return new Response(bytes, { headers: HEADERS });
  } catch (error) {
    if (error instanceof NotAPicture) return errorResponse(error.message, error.status);
    const gone = error instanceof UpstreamError && (error.status === 404 || error.status === 410);
    return errorResponse("The image could not be loaded.", gone ? 404 : 502);
  }
}
