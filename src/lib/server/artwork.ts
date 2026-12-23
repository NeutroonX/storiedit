import "server-only";
import { cacheLife } from "next/cache";
import type { FilmDetails } from "@/lib/film/types";

const HOST = "https://images.metahub.space";

async function exists(url: string): Promise<boolean> {
  const res = await fetch(url, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(2500) });
  if (res.status >= 500) throw new Error(`The artwork host answered ${res.status}`);
  return res.ok && (res.headers.get("content-type") ?? "").startsWith("image/");
}

/**
 * A further poster, still and the title's own lettering, found by IMDb id. No key needed.
 * Throws when the host is out of reach, so that an outage is never kept as "no artwork".
 */
async function findMore(imdbId: string) {
  "use cache";
  cacheLife("weeks");
  const [poster, backdrop, logo] = await Promise.all(
    [`${HOST}/poster/big/${imdbId}/img`, `${HOST}/background/big/${imdbId}/img`, `${HOST}/logo/medium/${imdbId}/img`].map(async (url) => ((await exists(url)) ? url : null)),
  );
  return { poster, backdrop, logo };
}

const joined = (known: string[], more: string | null) => (more ? [...known, more] : known);

export async function withMoreArt(film: FilmDetails): Promise<FilmDetails> {
  if (!film.imdbId) return film;
  const more = await findMore(film.imdbId).catch(() => null);
  if (!more) return film;
  const { poster, backdrop, logo } = more;
  return {
    ...film,
    poster: film.poster ?? poster,
    backdrop: film.backdrop ?? backdrop,
    posters: joined(film.posters, poster),
    backdrops: joined(film.backdrops, backdrop),
    logos: joined(film.logos, logo),
  };
}
