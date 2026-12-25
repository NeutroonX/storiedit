import { MAKER_CLICK } from "@/lib/maker";
import type { Asked, OwnerReport } from "@/lib/owner";
import { idOf, type Feedback } from "@/lib/server/feedback";
import { isAuto, nameOf, statusOf, type Invite, type Person } from "@/lib/server/invite/invites";
import { asOwner } from "@/lib/server/owner-guard";
import { shortly } from "@/lib/server/shortly";
import { database } from "@/lib/server/supabase";

const PRIVATE = { headers: { "cache-control": "private, no-store" } };

const EMPTY: OwnerReport = {
  connected: false, auto: true, totals: { visits: 0, people: 0, errors: 0 }, people: [], messages: [], signIns: [], errors: [], visits: [], diaries: [], clicks: [], usage: [], speed: [],
};

async function rows<T>(path: string): Promise<T[]> {
  const ask = database();
  return ask ? ((await ask(path)).rows as T[]) : [];
}

/**
 * What visitors did. The page asks again after every invite the owner decides on, which changes none of this,
 * so it may be a few seconds old. People, codes, messages and the owner's sign-in are always read afresh.
 */
const activity = shortly(20_000, async () => {
  const [totals, errors, visits, diaries, clicks, usage, speed] = await Promise.all([
    rows<OwnerReport["totals"]>("week_totals"),
    rows<OwnerReport["errors"][number]>("events?select=id,at,name,page,detail,visit:visits(invite,country,city,app,device)&kind=eq.error&order=at.desc&limit=200"),
    rows<OwnerReport["visits"][number]>("visits?select=*&order=started_at.desc&limit=200"),
    rows<OwnerReport["diaries"][number]>("events?select=name,at,visit,by:visits(invite)&kind=eq.diary&order=at.desc&limit=1000"),
    rows<OwnerReport["clicks"][number]>(`events?select=at,visit,by:visits(invite)&kind=eq.action&name=eq.${encodeURIComponent(MAKER_CLICK)}&order=at.desc&limit=1000`),
    rows<OwnerReport["usage"][number]>("week_usage?kind=neq.diary&order=times.desc&limit=200"),
    rows<OwnerReport["speed"][number]>("week_speed?order=name"),
  ]);
  return { totals: totals[0] ?? EMPTY.totals, errors, visits, diaries, clicks, usage, speed };
});

export function GET() {
  return asOwner(async (store, signIns) => {
    if (!store) return Response.json(EMPTY, PRIVATE);

    const [auto, people, codes, messages, happened] = await Promise.all([
      isAuto(store),
      rows<{ path: string; data: Person }>("records?select=path,data&path=like.people/*&limit=1000"),
      rows<{ path: string; data: Invite }>("records?select=path,data&path=like.codes/*&limit=1000"),
      rows<{ path: string; data: Feedback }>("records?select=path,data&path=like.feedback/*&order=path.desc&limit=300"),
      activity(),
    ]);
    const used = new Map<string, string>();
    for (const { data } of codes) if (data.usedAt && data.usedAt > (used.get(data.person) ?? "")) used.set(data.person, data.usedAt);
    // The newest are enough: addresses are erased after a week.
    const askedIn = people.map(({ data }) => data).filter((person) => person.askedIn).sort((a, b) => (b.waitingSince ?? b.joinedAt).localeCompare(a.waitingSince ?? a.joinedAt)).slice(0, 150).map((person) => person.askedIn);
    const asked = new Map((askedIn.length ? await rows<Asked>(`visits?select=id,ip,country,city,device&id=in.(${askedIn.join(",")})`) : []).map((visit) => [visit.id, visit]));
    const report: OwnerReport = {
      connected: true,
      auto,
      signIns,
      messages: messages.map(({ path, data }) => ({ ...data, id: idOf(path) })),
      people: people
        .map(({ path, data }) => {
          const id = path.slice("people/".length, -".json".length);
          return { id, invite: nameOf(id), email: data.email, joinedAt: data.joinedAt, sentAt: data.sentAt, usedAt: used.get(id) ?? null, status: statusOf(data), asked: asked.get(data.askedIn ?? "") ?? null };
        })
        .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt)),
      ...happened,
    };
    return Response.json(report, PRIVATE);
  });
}
