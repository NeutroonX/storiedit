import "server-only";
import type { FilmDetails } from "@/lib/film/types";
import { withMoreArt } from "./artwork";
import { getFilmPage } from "./letterboxd";

const SLUGS = [
  "dune-part-two",
  "interstellar",
  "the-dark-knight",
  "the-godfather",
  "la-la-land",
  "blade-runner-2049",
  "mad-max-fury-road",
  "spirited-away",
];

/** The films on the landing page. Any that cannot be fetched are left out. */
export async function getShowcase(): Promise<FilmDetails[]> {
  const films = await Promise.all(SLUGS.map(async (slug) => {
    const film = await getFilmPage(slug);
    return film && withMoreArt(film);
  }));
  return films.filter((film) => film !== null && film.poster !== null && film.backdrop !== null) as FilmDetails[];
}
