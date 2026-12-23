import { z } from "zod";
import { findFilm } from "@/lib/server/film";
import { errorResponse } from "@/lib/server/http";

const Query = z.object({
  title: z.string().min(1).max(200),
  year: z.coerce.number().int().min(1870).max(2100).nullable().default(null),
  slug: z.string().regex(/^[a-z0-9-]{1,200}$/).nullable().default(null),
  tmdbId: z.coerce.number().int().positive().nullable().default(null),
  tmdbType: z.enum(["movie", "tv"]).nullable().default(null),
  uri: z.string().max(60).nullable().default(null),
});

export async function GET(request: Request) {
  const query = Query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return errorResponse("That film reference is incomplete.", 400);

  const { uri, ...ref } = query.data;
  const film = await findFilm(ref, uri);
  if (!film) return errorResponse("No artwork was found for this film. Add your own under Art.", 404);
  return Response.json(film, { headers: { "cache-control": "public, max-age=86400" } });
}
