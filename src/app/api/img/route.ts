import sharp from "sharp";
import { errorResponse, fetchUpstream } from "@/lib/server/http";

/**
 * Artwork at the size a place needs, as WebP. It comes from this address so
 * that a canvas may read it, and so that a phone never downloads a print-size poster.
 */
const HOSTS = new Set(["a.ltrbxd.com", "image.tmdb.org", "images.metahub.space"]);
const SIZES = new Set([96, 240, 480, 960, 1440, 2160]);
const MAX_BYTES = 12 * 1024 * 1024;
const HEADERS = {
  "content-type": "image/webp",
  "cache-control": "public, max-age=2592000, immutable",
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
    const res = await fetchUpstream(url.href, { redirect: "error" });
    if (!/^image\/(jpeg|png|webp|avif)/.test(res.headers.get("content-type") ?? "")) return errorResponse("That address is not an image.", 415);
    if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) return errorResponse("That image is too large.", 413);
    const picture = sharp(await res.arrayBuffer(), { limitInputPixels: 40_000_000 }).resize(size, size, { fit: "inside", withoutEnlargement: true });
    // A blurred thumbnail stretched over the screen looks the same as blurring there, and costs the phone nothing.
    const output = await (soft ? picture.blur(size / 24) : picture).webp({ quality: soft ? 70 : 84 }).toBuffer();
    const bytes = new Uint8Array(output);
    keep(key, bytes);
    return new Response(bytes, { headers: HEADERS });
  } catch {
    return errorResponse("The image could not be loaded.", 502);
  }
}
