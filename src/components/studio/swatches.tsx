import { Plus } from "lucide-react";
import { cn } from "cn";
import { useT } from "@/hooks/use-t";

export const CLASSICS = ["#ffffff", "#000000", "#ff453a", "#ff9f0a", "#ffd60a", "#32d74b", "#64d2ff", "#ff5fa2"];

/** Colours to pick from, and unless they are `fixed`, a way to any other. */
export function Swatches({ colours, current, onPick, fixed }: { colours: string[]; current: string | null; onPick: (colour: string) => void; fixed?: boolean }) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center gap-3">
      {[...new Set(colours)].map((colour) => (
        <button
          key={colour}
          type="button"
          aria-label={t("Colour {colour}", { colour })}
          aria-pressed={current === colour}
          onClick={() => onPick(colour)}
          className={cn("size-10 rounded-full border border-white/25", current === colour && "outline-2 outline-offset-3 outline-white")}
          style={{ backgroundColor: colour }}
        />
      ))}
      {!fixed && <label className="glass relative flex size-10 items-center justify-center rounded-full focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-white">
        <Plus aria-hidden className="size-5" />
        <input type="color" aria-label={t("Choose any colour")} value={current ?? "#ffffff"} onChange={(event) => onPick(event.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </label>}
    </div>
  );
}
