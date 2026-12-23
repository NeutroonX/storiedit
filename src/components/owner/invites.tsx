"use client";

import { useMutation } from "@tanstack/react-query";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { decideInvite, type InviteDecision } from "@/lib/api";
import type { OwnerReport } from "@/lib/owner";
import { explain } from "@/lib/words";
import { device, place } from "./describe";

type Person = OwnerReport["people"][number];

/** Who may come in. Nobody gets a code until the owner says so, unless the switch is on. */
export function Invites({ report, onChange }: { report: OwnerReport; onChange: () => Promise<unknown> }) {
  const switchId = useId();
  // One at a time, so the mailbox is not asked to send everything at once.
  const decide = useMutation({
    mutationFn: async (decisions: InviteDecision[]) => {
      for (const decision of decisions) await decideInvite(decision);
    },
    onSettled: onChange,
  });
  const waiting = report.people.filter((person) => person.status === "waiting").sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
  const declined = report.people.filter((person) => person.status === "declined");
  const busy = decide.isPending;
  const approve = (people: Person[]) => decide.mutate(people.map(({ id }) => ({ action: "approve", id })));

  return (
    <section aria-label="Invites" className="mt-14 min-w-0">
      <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-4">
        <h2 className="display text-2xl sm:text-3xl">{waiting.length ? `${waiting.length} waiting for you` : "Nobody is waiting"}</h2>
        {waiting.length > 1 && <Button disabled={busy} onClick={() => approve(waiting)}>{busy ? "Sending…" : `Approve all ${waiting.length}`}</Button>}
      </div>

      <div className="mb-2 flex items-start justify-between gap-6 rounded-3xl bg-surface p-5">
        <label htmlFor={switchId}>
          <span className="block font-medium">Send codes automatically</span>
          <span className="mt-1 block max-w-prose text-sm text-quiet">
            {report.auto ? "On: everyone who asks gets a code at once, up to 100 a day." : "Off: nobody gets a code until you approve them."}
          </span>
        </label>
        <Switch id={switchId} checked={report.auto} disabled={busy} onCheckedChange={(on: boolean) => decide.mutate([{ action: "auto", on }])} />
      </div>

      {decide.isError && <p role="alert" className="mt-3 text-sm text-destructive">{explain(decide.error)}</p>}

      {!!waiting.length && (
        <ul className="divide-y divide-border">
          {waiting.map((person) => (
            <li key={person.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
              <div className="min-w-0">
                <p className="font-medium break-all">{person.email}</p>
                {person.asked && <p className="mt-1 text-sm">{person.asked.ip ? `IP ${person.asked.ip}` : "IP erased"}, {place(person.asked)}, {device(person.asked)}</p>}
                <p className="mt-1 text-sm text-quiet">{person.sentAt ? "Used a code before and asks for another" : `Asked ${new Date(person.joinedAt).toLocaleString("en", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="glass" disabled={busy} aria-label={`Decline ${person.email}`} onClick={() => decide.mutate([{ action: "decline", id: person.id }])}>Decline</Button>
                <Button disabled={busy} aria-label={`Approve ${person.email}`} onClick={() => approve([person])}>Approve</Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!!declined.length && (
        <details className="mt-4">
          <summary className="cursor-pointer rounded-lg text-quiet">{declined.length} declined</summary>
          <ul className="mt-2 divide-y divide-border">
            {declined.map((person) => (
              <li key={person.id} className="flex items-center justify-between gap-6 py-3">
                <span className="min-w-0 break-all">{person.email}</span>
                <Button variant="glass" disabled={busy} aria-label={`Approve ${person.email} after all`} onClick={() => approve([person])}>Approve</Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
