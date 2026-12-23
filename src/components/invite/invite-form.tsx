"use client";

import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useId, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { askInvite, enterCode } from "@/lib/api";
import { explain, t } from "@/lib/words";

/** The page they were on their way to, as long as it is on this site. */
function destination(): string {
  const to = URL.parse(new URLSearchParams(location.search).get("to") ?? "/", location.origin);
  return to?.origin === location.origin ? to.pathname + to.search : "/";
}

const onHash = (changed: () => void) => {
  addEventListener("hashchange", changed);
  return () => removeEventListener("hashchange", changed);
};

/** One field at a time: an email to ask for a code, or the code itself. The link in the email fills in the code. */
export function InviteForm() {
  const linked = useSyncExternalStore(onHash, () => location.hash.slice(1), () => "");
  const [chosen, setStep] = useState<"email" | "code" | null>(null);
  const [email, setEmail] = useState("");
  const [typed, setTyped] = useState<string | null>(null);
  const noteId = useId();
  const step = chosen ?? (linked ? "code" : "email");
  const code = typed ?? linked;

  const ask = useMutation({ mutationFn: askInvite, onSuccess: ({ status }) => status === "sent" && setStep("code") });
  // A full load, so that nothing the browser fetched while locked out is used again.
  const enter = useMutation({ mutationFn: enterCode, onSuccess: () => location.assign(destination()) });

  const asking = step === "email";
  const current = asking ? ask : enter;
  const busy = current.isPending || enter.isSuccess;
  const value = asking ? email : code;
  const note = asking
    ? ask.data?.status === "listed" ? "You are on the list. Your code will come by email." : "Your code comes by email. We never share your address."
    : ask.data?.status === "sent" ? "Check your inbox and spam folder. Your code works once." : "Your code works once, and this browser stays unlocked.";

  return (
    <form
      className="w-full max-w-md"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy || !value.trim()) return;
        if (asking) ask.mutate(email);
        else enter.mutate(code);
      }}
    >
      <div className="flex gap-2">
        <Input
          key={step}
          type={asking ? "email" : "text"}
          value={value}
          onChange={(event) => (asking ? setEmail : setTyped)(event.target.value)}
          aria-label={t(asking ? "Email address" : "Invite code")}
          aria-invalid={current.isError}
          aria-describedby={noteId}
          placeholder={asking ? t("you@example.com") : "XXXX-XXXX-XXXX"}
          autoComplete={asking ? "email" : "one-time-code"}
          autoCapitalize={asking ? "none" : "characters"}
          autoCorrect="off"
          spellCheck={false}
          maxLength={asking ? 254 : 64}
          className="h-13"
        />
        <Button type="submit" disabled={busy || !value.trim()} className="h-13">
          {busy && <Loader2 aria-hidden className="animate-spin" />}
          {t(asking ? "Get my invite" : "Let me in")}
        </Button>
      </div>
      {current.isError ? (
        <p id={noteId} role="alert" className="mt-3 text-sm text-destructive">{explain(current.error)}</p>
      ) : (
        <p id={noteId} role="status" className="mt-3 text-sm text-quiet">{t(note)} <Link href="/privacy" className="whitespace-nowrap rounded-sm text-foreground underline decoration-tint underline-offset-4">{t("What we keep")}</Link></p>
      )}
      <Button type="button" variant="glass" className="mt-4" onClick={() => setStep(asking ? "code" : "email")}>
        {t(asking ? "I have a code" : "I need a code")}
      </Button>
    </form>
  );
}
