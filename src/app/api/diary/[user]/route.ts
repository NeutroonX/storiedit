import { errorResponse } from "@/lib/server/http";
import { getDiary } from "@/lib/server/letterboxd";

export async function GET(_request: Request, ctx: RouteContext<"/api/diary/[user]">) {
  const username = (await ctx.params).user.toLowerCase();
  if (!/^[a-z0-9_]{2,15}$/.test(username)) {
    return errorResponse("Usernames use letters, numbers and underscores.", 400);
  }

  const feed = await getDiary(username);
  if (feed.ok) return Response.json({ username, source: "feed", entries: feed.entries });
  if (feed.status === 404) return errorResponse("No public diary was found for that username.", 404);
  return errorResponse("Letterboxd is not answering right now. Try again in a minute.", 502);
}
