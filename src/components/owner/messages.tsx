"use client";

import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { settleFeedback, type FeedbackDecision } from "@/lib/api";
import type { OwnerReport } from "@/lib/owner";
import { explain } from "@/lib/words";
import { device } from "./describe";

type Message = OwnerReport["messages"][number];

const when = (iso: string) => new Date(iso).toLocaleString("en", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Bugs and wishes that people sent in. `name` says who came in with an invite, by email where there is one. */
export function Messages({ messages, name, onChange }: { messages: Message[]; name: (invite: string | null) => string; onChange: () => Promise<unknown> }) {
  const settle = useMutation({ mutationFn: settleFeedback, onSettled: onChange });
  const open = messages.filter((message) => !message.doneAt);
  const done = messages.filter((message) => message.doneAt);
  const button = (message: Message, action: FeedbackDecision["action"], label: string) => (
    <Button variant="glass" disabled={settle.isPending} aria-label={`${label}: ${message.text.slice(0, 60)}`} onClick={() => settle.mutate({ action, id: message.id })}>{label}</Button>
  );
  const row = (message: Message, buttons: React.ReactNode) => {
    const from = name(message.invite);
    return (
      <li key={message.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 py-4">
        <div className="min-w-0 flex-1 basis-72">
          <p className="text-sm font-medium text-tint">{message.kind === "bug" ? "Bug" : "Feature"}</p>
          <p className="mt-1 break-words whitespace-pre-wrap">{message.text}</p>
          <p className="mt-2 text-sm break-words text-quiet">
            {from.includes("@") ? <a href={`mailto:${from}?subject=${encodeURIComponent("Your message to Storied IT")}`} className="rounded-sm text-foreground underline decoration-tint underline-offset-4">{from}</a> : from}
            {`, ${when(message.at)}, on ${message.page}, ${device(message)}, ${message.device.browser}`}
          </p>
        </div>
        <div className="flex gap-2">{buttons}</div>
      </li>
    );
  };

  return (
    <section aria-label="Messages" className="mt-14 min-w-0">
      <h2 className="display mb-4 flex min-h-11 items-center text-2xl sm:text-3xl">{open.length === 1 ? "1 message for you" : open.length ? `${open.length} messages for you` : "No new messages"}</h2>
      {settle.isError && <p role="alert" className="mb-3 text-sm text-destructive">{explain(settle.error)}</p>}
      {open.length ? <ul className="divide-y divide-border">{open.map((message) => row(message, button(message, "done", "Done")))}</ul> : <p className="text-quiet">Bugs and wishes that people send from the site arrive here.</p>}
      {!!done.length && (
        <details className="mt-4">
          <summary className="cursor-pointer rounded-lg text-quiet">{done.length} done</summary>
          <ul className="mt-2 divide-y divide-border">{done.map((message) => row(message, <>{button(message, "open", "Open again")}{button(message, "delete", "Delete")}</>))}</ul>
        </details>
      )}
    </section>
  );
}
