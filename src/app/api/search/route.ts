import { guessFilmPage } from "@/lib/server/film";
import { errorResponse } from "@/lib/server/http";
import { hasTmdb, searchTmdb, type SearchHit } from "@/lib/server/tmdb";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 2 || query.length > 100) return errorResponse("Type at least two letters.", 400);

  if (hasTmdb()) {
    try {
      return Response.json({ exactOnly: false, results: await searchTmdb(query) });
    } catch {
      return errorResponse("Film search is not answering right now.", 502);
    }
  }

  // Without a TMDB key only an exact title, with an optional year, can be found.
  const parts = /^(.*?)(?:\s+\(?((?:18|19|20)\d{2})\)?)?$/.exec(query);
  const film = await guessFilmPage(parts?.[1] || query, parts?.[1] && parts[2] ? Number(parts[2]) : null);
  const results: SearchHit[] = film ? [film] : [];
  return Response.json({ exactOnly: true, results });
}
