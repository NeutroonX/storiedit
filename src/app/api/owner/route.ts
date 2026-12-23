import { cookies } from "next/headers";
import { MAKER_CLICK } from "@/lib/maker";
import { OWNER, type OwnerReport } from "@/lib/owner";
import { errorResponse } from "@/lib/server/http";
import { nameOf, type Invite, type Person } from "@/lib/server/invite/invites";
import { checkPass, gateSecret, PASS } from "@/lib/server/invite/pass";
import { database } from "@/lib/server/supabase";

const PRIVATE = { headers: { "cache-control": "private, no-store" } };

export async function GET() {
  const secret = gateSecret();
  const pass = (await cookies()).get(PASS)?.value;
  if (!secret || checkPass(secret, pass).who !== OWNER) return errorResponse("This page opens with the owner's code.", 403);

  const ask = database();
  const empty: OwnerReport = { connected: false, totals: { visits: 0, people: 0, errors: 0 }, people: [], errors: [], visits: [], diaries: [], clicks: [], usage: [], speed: [] };
  if (!ask) return Response.json(empty, PRIVATE);

  const rows = async <T>(path: string) => (await ask(path)).rows as T[];
  try {
    const [people, codes, totals, errors, visits, diaries, clicks, usage, speed] = await Promise.all([
      rows<{ path: string; data: Person }>("records?select=path,data&path=like.people/*&limit=1000"),
      rows<{ path: string; data: Invite }>("records?select=path,data&path=like.codes/*&limit=1000"),
      rows<OwnerReport["totals"]>("week_totals"),
      rows<OwnerReport["errors"][number]>("events?select=id,at,name,page,detail,visit:visits(invite,country,city,app,device)&kind=eq.error&order=at.desc&limit=200"),
      rows<OwnerReport["visits"][number]>("visits?select=*&order=started_at.desc&limit=100"),
      rows<OwnerReport["diaries"][number]>("events?select=name,at,visit,by:visits(invite)&kind=eq.diary&order=at.desc&limit=1000"),
      rows<OwnerReport["clicks"][number]>(`events?select=at,visit,by:visits(invite)&kind=eq.action&name=eq.${encodeURIComponent(MAKER_CLICK)}&order=at.desc&limit=1000`),
      rows<OwnerReport["usage"][number]>("week_usage?kind=neq.diary&order=times.desc&limit=200"),
      rows<OwnerReport["speed"][number]>("week_speed?order=name"),
    ]);
    const used = new Map<string, string>();
    for (const { data } of codes) if (data.usedAt && data.usedAt > (used.get(data.person) ?? "")) used.set(data.person, data.usedAt);
    const report: OwnerReport = {
      connected: true,
      totals: totals[0] ?? empty.totals,
      people: people
        .map(({ path, data: { email, joinedAt, sentAt } }) => {
          const id = path.slice("people/".length, -".json".length);
          return { invite: nameOf(id), email, joinedAt, sentAt, usedAt: used.get(id) ?? null };
        })
        .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt)),
      errors,
      visits,
      diaries,
      clicks,
      usage,
      speed,
    };
    return Response.json(report, PRIVATE);
  } catch (error) {
    console.error("The owner's page could not be filled.", error instanceof Error ? error.message : error);
    return errorResponse("The database is not answering. Try again in a minute.", 502);
  }
}
