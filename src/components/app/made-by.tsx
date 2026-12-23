import Link from "next/link";
import { MAKER } from "@/lib/maker";
import { t } from "@/lib/words";

export function MadeBy({ className }: { className?: string }) {
  return (
    <p className={className}>
      {t("Made by")}{" "}
      <a href={MAKER.url} target="_blank" rel="noreferrer" className="rounded-sm font-medium text-foreground underline decoration-tint underline-offset-4">{MAKER.name}</a>
      <Link href="/privacy" className="ml-4 rounded-sm underline decoration-tint underline-offset-4 hover:text-foreground">{t("Privacy")}</Link>
    </p>
  );
}
