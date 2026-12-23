import { useT } from "@/hooks/use-t";
import { MAKER } from "@/lib/maker";

export function MadeBy({ className }: { className?: string }) {
  const t = useT();
  return (
    <p className={className}>
      {t("Made by")}{" "}
      <a href={MAKER.url} target="_blank" rel="noreferrer" className="rounded-sm font-medium text-foreground underline decoration-tint underline-offset-4">{MAKER.name}</a>
    </p>
  );
}
