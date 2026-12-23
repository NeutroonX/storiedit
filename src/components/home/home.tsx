"use client";

import type { FilmDetails } from "@/lib/film/types";
import { useLibrary } from "@/lib/store/library";
import { DiaryHome } from "./diary-home";
import { Landing } from "./landing";

export function Home({ films }: { films: FilmDetails[] }) {
  const library = useLibrary((state) => state.library);
  return library?.entries.length ? <DiaryHome library={library} /> : <Landing films={films} />;
}
