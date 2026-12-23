"use client";

import { MAKER, MAKER_CLICK } from "@/lib/maker";
import { track } from "@/lib/telemetry/track";
import { t } from "@/lib/words";

const noteClick = () => track("action", MAKER_CLICK);

export function MadeBy({ className }: { className?: string }) {
  return (
    <p className={className}>
      {t("Made by")}{" "}
      <a href={MAKER.url} target="_blank" rel="noreferrer" onClick={noteClick} onAuxClick={(event) => event.button === 1 && noteClick()} className="rounded-sm font-medium text-foreground underline decoration-tint underline-offset-4">{MAKER.name}</a>
    </p>
  );
}
