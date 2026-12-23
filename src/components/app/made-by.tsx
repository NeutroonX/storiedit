import { MAKER } from "@/lib/maker";
import { t } from "@/lib/words";

export function MadeBy({ className }: { className?: string }) {
  return (
    <p className={className}>
      {t("Made by")}{" "}
      <a href={MAKER.url} target="_blank" rel="noreferrer" className="rounded-sm font-medium text-foreground underline decoration-tint underline-offset-4">{MAKER.name}</a>
    </p>
  );
}
