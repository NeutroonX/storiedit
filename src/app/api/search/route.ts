import { guessFilmPage } from "@/lib/server/film";
import { errorResponse } from "@/lib/server/http";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 2 || query.length > 100) return errorResponse("Type at least two letters.", 400);

  // Only an exact title, with an optional year, can be found here. Readers with a TMDB key search there instead.
  const parts = /^(.*?)(?:\s+\(?((?:18|19|20)\d{2})\)?)?$/.exec(query);
  const film = await guessFilmPage(parts?.[1] || query, parts?.[1] && parts[2] ? Number(parts[2]) : null);
  return Response.json({ results: film ? [film] : [] });
}
