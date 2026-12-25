"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Download, RefreshCw } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";
import { Footer } from "@/components/app/footer";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, closeOwnerPage, fetchOwnerReport, openOwnerPage } from "@/lib/api";
import { download } from "@/lib/card/export";
import { toCsv } from "@/lib/csv";
import { MAKER } from "@/lib/maker";
import { OWNER, type OwnerReport } from "@/lib/owner";
import { explain } from "@/lib/words";
import { device, place } from "./describe";
import { Invites } from "./invites";
import { Messages } from "./messages";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null);

export function Owner() {
  const report = useQuery({ queryKey: ["owner"], queryFn: ({ signal }) => fetchOwnerReport(signal), staleTime: 0 });
  const shut = report.error instanceof ApiError && report.error.status === 403;
  // Signed out, or half a day has passed: what was loaded before must not stay on screen.
  const data = shut ? undefined : report.data;
  return (
    <div className="pb-(--nav-space)">
      <TopBar account={false}>
        {data?.connected && (
          <Button variant="glass" size="icon" aria-label="Load again" disabled={report.isFetching} onClick={() => report.refetch()}>
            <RefreshCw aria-hidden className={cn(report.isFetching && "animate-spin motion-reduce:animate-none")} />
          </Button>
        )}
      </TopBar>
      <main className="mx-auto max-w-7xl px-5 pt-6 sm:px-8">
        <h1 className="display text-4xl sm:text-6xl">Behind the screen</h1>
        {report.isPending && <p role="status" className="mt-6 text-quiet">Loading…</p>}
        {shut && <OwnerCode onOpen={() => report.refetch()} />}
        {report.isError && !shut && <p role="alert" className="mt-6 text-destructive">{explain(report.error)}</p>}
        {data && !data.connected && <p className="mt-6 max-w-lg text-quiet">The database is not connected yet, so there is nothing to show.</p>}
        {data?.connected && <Report report={data} onChange={() => report.refetch()} />}
      </main>
      <Footer />
    </div>
  );
}

function OwnerCode({ onOpen }: { onOpen: () => void }) {
  const [code, setCode] = useState("");
  const enter = useMutation({ mutationFn: openOwnerPage, onSuccess: onOpen });
  return (
    <form
      className="mt-6 max-w-md"
      onSubmit={(event) => {
        event.preventDefault();
        if (code.trim()) enter.mutate(code);
      }}
    >
      <p className="mb-5 text-quiet">Enter the owner’s code. It opens this page for 12 hours.</p>
      <div className="flex gap-2">
        <Input type="password" value={code} onChange={(event) => setCode(event.target.value)} aria-label="Owner's code" autoComplete="current-password" spellCheck={false} className="h-13" />
        <Button type="submit" disabled={enter.isPending || !code.trim()} className="h-13">Open</Button>
      </div>
      {enter.isError && <p role="alert" className="mt-3 text-sm text-destructive">{explain(enter.error)}</p>}
    </form>
  );
}

function Report({ report, onChange }: { report: OwnerReport; onChange: () => Promise<unknown> }) {
  const [turned, setPage] = useState(0);
  const pages = Math.ceil(report.visits.length / PER_PAGE);
  // The list can be shorter after loading again.
  const page = Math.min(turned, Math.max(0, pages - 1));
  const emails = new Map(report.people.map((person) => [person.invite, person.email]));
  const name = (invite: string | null) => (invite === OWNER ? "You" : (emails.get(invite ?? "") ?? "Guest"));
  const askers = new Map(report.people.flatMap((person) => (person.asked ? [[person.asked.id, person.email]] : [])));
  /** An invited person by email, and someone still waiting by the email they asked with. */
  const visitor = (visit: OwnerReport["visits"][number]) => (visit.invite ? name(visit.invite) : (askers.get(visit.id) ?? "Guest"));
  /** What they asked from, or else what they last visited with. */
  const deviceOf = (person: OwnerReport["people"][number]) => {
    const seen = person.asked ?? report.visits.find((visit) => visit.invite === person.invite);
    return seen ? device(seen) : null;
  };
  const addressOf = (person: OwnerReport["people"][number]) => person.asked?.ip ?? report.visits.find((visit) => visit.invite === person.invite && visit.ip)?.ip ?? null;
  const diaries = usernames(report.diaries);
  const openedBy = (invite: string) => diaries.filter((diary) => diary.invites.has(invite)).map((diary) => `@${diary.name}`).join(", ");
  const clickers = whoClicked(report.clicks);
  const openedIn = new Map<string, string[]>();
  for (const { visit, name: diary } of report.diaries) openedIn.set(visit, [...new Set([...(openedIn.get(visit) ?? []), `@${diary}`])]);
  const used = report.people.filter((person) => person.usedAt).length;
  const sentTo = (person: OwnerReport["people"][number]) => (person.status === "waiting" ? "Waiting for you" : person.status === "declined" ? "Declined" : when(person.sentAt));

  return (
    <>
      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4">
        <Figure label="Asked for an invite" value={report.people.length} />
        <Figure label="Used their code" value={used} />
        <Figure label="Visits in 7 days" value={report.totals.visits} />
        <Figure label="Errors in 7 days" value={report.totals.errors} />
      </dl>

      <Invites report={report} onChange={onChange} />

      <Messages messages={report.messages} name={name} onChange={onChange} />

      <Section
        title="People"
        empty={!report.people.length && "Nobody has asked for an invite yet."}
        action={
          <Button
            variant="glass"
            onClick={() => download(new Blob([toCsv([["Email", "Letterboxd", "IP address", "Device", "Asked", "Code sent", "Code used"], ...report.people.map((person) => [person.email, openedBy(person.invite), addressOf(person), deviceOf(person), person.joinedAt, person.sentAt, person.usedAt])])], { type: "text/csv" }), "storied-it-people.csv")}
          >
            <Download aria-hidden />
            Download
          </Button>
        }
      >
        <Table head={["Email", "Letterboxd", "IP address", "Device", "Asked", "Code sent", "Code used"]} rows={report.people.map((person) => [person.email, openedBy(person.invite) || "None yet", addressOf(person) ?? "Not kept", deviceOf(person) ?? "Not known", when(person.joinedAt), sentTo(person), when(person.usedAt) ?? "Not yet"])} />
      </Section>

      <Section title="Letterboxd usernames" empty={!diaries.length && "Nobody has opened a diary yet."}>
        <Table
          head={["Username", "Opened by", "Visits", "Last opened"]}
          rows={diaries.map((diary) => [
            <a key="link" href={`https://letterboxd.com/${encodeURIComponent(diary.name)}/`} target="_blank" rel="noreferrer" className="rounded-sm underline decoration-tint underline-offset-4">@{diary.name}</a>,
            [...new Set([...diary.invites].map(name))].join(", "),
            String(diary.visits.size),
            when(diary.last),
          ])}
        />
      </Section>

      <Section title="Clicks to your Letterboxd" empty={!clickers.length && "Nobody has clicked your name yet."}>
        <p className="mb-3 text-quiet">{report.clicks.length === 1 ? "1 click" : `${report.clicks.length} clicks`} on “Made by {MAKER.name}”.</p>
        <Table
          head={["Who", "Their Letterboxd", "Clicks", "Last click"]}
          rows={clickers.map(({ invite, visit, times, last }) => [name(invite), openedIn.get(visit)?.join(", ") ?? ((personal(invite) && openedBy(invite)) || "Not known"), String(times), when(last)])}
        />
      </Section>

      <Section title="Errors" empty={!report.errors.length && "Nothing has gone wrong."}>
        <ul className="divide-y divide-border">
          {group(report.errors).map(({ latest, times }) => (
            <li key={latest.id}>
              <details className="py-4">
                <summary className="cursor-pointer rounded-lg">
                  <span className="font-medium break-words">{latest.name}</span>
                  <span className="mt-1 block text-sm text-quiet">{times === 1 ? "Once" : `${times} times`}, last {when(latest.at)} on {latest.page}{latest.detail?.while && `, while: ${latest.detail.while}`}</span>
                </summary>
                <p className="mt-3 text-sm">{name(latest.visit?.invite ?? null)}, {latest.visit ? `${device(latest.visit)}, ${latest.visit.device.browser}` : "unknown device"}, {place(latest.visit)}</p>
                {latest.detail?.stack && <pre tabIndex={0} aria-label="Where it happened" className="mt-3 max-h-72 overflow-auto rounded-2xl bg-surface p-4 text-xs leading-relaxed">{latest.detail.stack}</pre>}
              </details>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Latest visits" empty={!report.visits.length && "No visits yet."} action={pages > 1 && <Pager page={page} pages={pages} onTurn={setPage} />}>
        <ul className="divide-y divide-border">
          {report.visits.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((visit) => (
            <li key={visit.id} className="grid gap-x-8 gap-y-1 py-4 text-sm sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_minmax(0,1.4fr)]">
              <div className="min-w-0 max-lg:sm:col-span-2">
                <p className="text-base font-medium break-words">{visitor(visit)}</p>
                <p className="mt-1 break-words text-quiet">{openedIn.get(visit.id)?.join(", ") ?? ((personal(visit.invite) && openedBy(visit.invite)) || "No Letterboxd name yet")}, {when(visit.started_at)}</p>
              </div>
              <div className="min-w-0">
                <p className="break-words">{device(visit)}</p>
                <p className="mt-1 text-quiet">{[visit.device.browser, visit.device.screen && `${visit.device.screen} screen`].filter(Boolean).join(", ")}</p>
              </div>
              <div className="min-w-0">
                <p className="break-words">{visit.ip ? `IP ${visit.ip}` : "IP erased"}</p>
                <p className="mt-1 break-words text-quiet">{place(visit)}, {visit.device.from ?? visit.device.campaign ? `from ${visit.device.from ?? visit.device.campaign}` : "came directly"}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <div className="grid gap-x-10 lg:grid-cols-2">
        <Usage title="Pages" kind="page" report={report} />
        <Usage title="Choices" kind="action" report={report} />
      </div>

      <Section title="Speed" empty={!report.speed.length && "Not measured yet."}>
        <p className="mb-3 text-quiet">Three out of four visits were at least this fast in the last 7 days.</p>
        <Table head={["Measure", "Value", "Measured"]} rows={report.speed.map(({ name: measure, value, samples }) => [SPEED[measure] ?? measure, measure === "CLS" ? value.toFixed(2) : `${(value / 1000).toFixed(2)} s`, `${samples} times`])} />
      </Section>

      <Section title="Sign-ins to this page" empty={!report.signIns.length && "None yet."} action={<SignOut onOut={onChange} />}>
        <p className="mb-3 text-quiet">If you see one that was not you, sign out everywhere and ask for a new owner’s code.</p>
        <Table head={["Result", "When", "Device", "Place"]} rows={report.signIns.map((item) => [item.ok ? "Opened" : "Wrong code", when(item.at), item.device, item.place ?? "Unknown place"])} />
      </Section>
    </>
  );
}

const PER_PAGE = 10;

function Pager({ page, pages, onTurn }: { page: number; pages: number; onTurn: (page: number) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="glass" size="icon" aria-label="Newer visits" disabled={page === 0} onClick={() => onTurn(page - 1)}><ChevronLeft aria-hidden /></Button>
      <span role="status" className="min-w-14 text-center text-sm text-quiet tabular-nums">{page + 1} of {pages}</span>
      <Button variant="glass" size="icon" aria-label="Older visits" disabled={page === pages - 1} onClick={() => onTurn(page + 1)}><ChevronRight aria-hidden /></Button>
    </div>
  );
}

function SignOut({ onOut }: { onOut: () => Promise<unknown> }) {
  const out = useMutation({ mutationFn: closeOwnerPage, onSuccess: onOut });
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button variant="glass" disabled={out.isPending} onClick={() => out.mutate(false)}>Sign out</Button>
      <Button variant="glass" disabled={out.isPending} onClick={() => out.mutate(true)}>Sign out everywhere</Button>
      {out.isError && <p role="alert" className="w-full text-right text-sm text-destructive">{explain(out.error)}</p>}
    </div>
  );
}

const SPEED: Record<string, string> = { TTFB: "Server answers", FCP: "First thing appears", LCP: "Main picture appears", INP: "Reacts to a tap", CLS: "Layout movement (0 is still)", FID: "First tap" };


function usernames(opened: OwnerReport["diaries"]) {
  const found = new Map<string, { name: string; last: string; visits: Set<string>; invites: Set<string> }>();
  for (const { name, at, visit, by } of opened) {
    const known = found.get(name) ?? { name, last: at, visits: new Set(), invites: new Set() };
    known.visits.add(visit);
    known.invites.add(by?.invite ?? "");
    found.set(name, known);
  }
  return [...found.values()];
}

/** Each emailed code belongs to one person. Master codes are shared, so their visits are counted apart. */
const personal = (invite: string | null): invite is string => !!invite && (invite === OWNER || !invite.startsWith("master-"));

function whoClicked(clicks: OwnerReport["clicks"]) {
  const found = new Map<string, { invite: string | null; visit: string; times: number; last: string }>();
  for (const { at, visit, by } of clicks) {
    const invite = by?.invite ?? null;
    const key = personal(invite) ? invite : visit;
    const known = found.get(key);
    if (known) known.times++;
    else found.set(key, { invite, visit, times: 1, last: at });
  }
  return [...found.values()];
}

function group(errors: OwnerReport["errors"]) {
  const found = new Map<string, { latest: OwnerReport["errors"][number]; times: number }>();
  for (const error of errors) {
    const known = found.get(error.name);
    if (known) known.times++;
    else found.set(error.name, { latest: error, times: 1 });
  }
  return [...found.values()];
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="mt-1 text-sm text-quiet">{label}</dt>
      <dd className="display text-5xl tabular-nums">{value.toLocaleString("en")}</dd>
    </div>
  );
}

function Section({ title, empty, action, children }: { title: string; empty?: string | false; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="mt-14 min-w-0">
      <div className="mb-4 flex min-h-11 items-center justify-between gap-4">
        <h2 className="display text-2xl sm:text-3xl">{title}</h2>
        {!empty && action}
      </div>
      {empty ? <p className="text-quiet">{empty}</p> : children}
    </section>
  );
}

function Usage({ title, kind, report }: { title: string; kind: OwnerReport["usage"][number]["kind"]; report: OwnerReport }) {
  const rows = report.usage.filter((item) => item.kind === kind).slice(0, 12);
  return (
    <Section title={title} empty={!rows.length && "None in the last 7 days."}>
      <Table head={["Name", "Times"]} rows={rows.map((item) => [item.name, String(item.times)])} />
    </Section>
  );
}

/** Wide ones scroll inside their own frame, so the page never does. */
function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div tabIndex={0} role="group" aria-label={head.join(", ")} className="max-h-[34rem] overflow-auto rounded-2xl">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-background">
          <tr>{head.map((label) => <th key={label} scope="col" className="border-b py-3 pr-6 font-medium whitespace-nowrap text-quiet">{label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border/60 last:border-0">
              {row.map((value, j) => <td key={j} className={cn("py-3 pr-6 whitespace-nowrap", j === 0 ? "font-medium" : "text-quiet tabular-nums")}>{value}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
