"use client";

import { useMutation } from "@tanstack/react-query";
import { Bug, Lightbulb, Loader2 } from "lucide-react";
import { useId } from "react";
import { create } from "zustand";
import { cn } from "cn";
import { Dialog } from "@/components/dialog";
import { Button } from "@/components/ui/button";
import { sendFeedback } from "@/lib/api";
import { FEEDBACK_MAX, type FeedbackKind } from "@/lib/feedback";
import { explain, t } from "@/lib/words";

/** The two ways to write to the maker. */
export const WAYS = {
  bug: { name: "Report a bug", Icon: Bug, ask: "What did you do, and what went wrong?", example: "I pressed Save video and nothing happened." },
  feature: { name: "Request a feature", Icon: Lightbulb, ask: "What should Storied IT do that it can't do yet?", example: "A card for TV shows, season by season." },
} as const satisfies Record<FeedbackKind, object>;

interface FeedbackState {
  kind: FeedbackKind;
  open: boolean;
  /** Counts the times it was opened, so that each one starts afresh. */
  times: number;
  /** What was written and not sent stays until the page is closed. */
  drafts: Record<FeedbackKind, string>;
  ask: (kind: FeedbackKind) => void;
  close: () => void;
  write: (text: string) => void;
}

export const useFeedback = create<FeedbackState>((set) => ({
  kind: "bug",
  open: false,
  times: 0,
  drafts: { bug: "", feature: "" },
  ask: (kind) => set(({ times }) => ({ kind, open: true, times: times + 1 })),
  close: () => set({ open: false }),
  write: (text) => set(({ kind, drafts }) => ({ drafts: { ...drafts, [kind]: text } })),
}));

/** Stands once at the end of the page, so that it outlives the menu it was opened from. */
export function FeedbackDialog() {
  const times = useFeedback((state) => state.times);
  return times > 0 && <Form key={times} />;
}

function Form() {
  const { kind, open, drafts, close, write } = useFeedback();
  const id = useId();
  const send = useMutation({ mutationFn: sendFeedback, onSuccess: () => write("") });
  const { name, ask, example } = WAYS[kind];
  const text = drafts[kind];
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && close()}
      size="sm"
      className="rounded-4xl! [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:tracking-[-0.035em] [&_p]:text-[15px]"
      title={t(send.isSuccess ? "Thank you" : name)}
      description={t(send.isSuccess ? "Your message has reached the maker." : ask)}
      footer={
        send.isSuccess ? (
          <Button variant="glass" size="lg" className="w-full" onClick={close}>{t("Close")}</Button>
        ) : (
          <Button type="submit" form={id} size="lg" className="w-full" disabled={send.isPending || !text.trim()}>
            {send.isPending && <Loader2 aria-hidden className="animate-spin" />}
            {t("Send")}
          </Button>
        )
      }
    >
      {!send.isSuccess && (
        <form
          id={id}
          onSubmit={(event) => {
            event.preventDefault();
            if (!send.isPending && text.trim()) send.mutate({ kind, text, page: location.pathname.slice(0, 200) });
          }}
        >
          <textarea
            aria-label={t("Your message")}
            aria-describedby={`${id}-note`}
            rows={5}
            maxLength={FEEDBACK_MAX}
            placeholder={t("For example: {example}", { example })}
            value={text}
            onChange={(event) => write(event.target.value)}
            className="glass block w-full resize-none rounded-2xl px-4 py-3 text-base leading-relaxed outline-none placeholder:text-quiet focus-visible:outline-2 focus-visible:outline-foreground"
          />
          <p id={`${id}-note`} className="mt-3 text-quiet">{t("The page you are on, your browser and your invite are sent with it, so the maker can look into it and write back.")}</p>
          {send.isError && <p role="alert" className="mt-3 text-destructive">{explain(send.error)}</p>}
        </form>
      )}
    </Dialog>
  );
}

/** Asks for bugs and wishes, at the end of the home page. */
export function FeedbackCard({ className }: { className?: string }) {
  const ask = useFeedback((state) => state.ask);
  return (
    <section className={cn("mx-auto max-w-7xl px-5 sm:px-8", className)}>
      <div className="glass flex flex-wrap items-center justify-between gap-x-10 gap-y-6 rounded-4xl p-6 sm:p-8">
        <div>
          <h2 className="display text-2xl sm:text-3xl">{t("Found a bug? Missing something?")}</h2>
          <p className="mt-2 max-w-md text-quiet">{t("Tell the maker what to fix or build next.")}</p>
        </div>
        <div className="flex flex-wrap gap-2.5 max-sm:w-full max-sm:*:flex-1">
          {(Object.keys(WAYS) as FeedbackKind[]).map((kind) => {
            const { name, Icon } = WAYS[kind];
            return <Button key={kind} variant="glass" size="lg" className="max-sm:px-5" onClick={() => ask(kind)}><Icon aria-hidden />{t(name)}</Button>;
          })}
        </div>
      </div>
    </section>
  );
}
