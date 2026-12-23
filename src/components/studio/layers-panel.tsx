import { Eye, EyeOff, Stamp, Type } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/use-t";
import { stacked } from "@/lib/card/paint";
import type { Edits, Layer } from "@/lib/card/types";
import { useStudio } from "@/lib/store/studio";
import { Field } from "./field";

const wordsOf = (layer: Layer) => (layer.type === "text" ? layer.lines.map((line) => line.text).join(" ") : null);

/** Everything on the card that can be moved, front to back, and things to add. */
export function LayersPanel({ layers, edits, onSelect }: { layers: Layer[]; edits: Edits; onSelect: (id: string) => void }) {
  const t = useT();
  const editLayer = useStudio((state) => state.editLayer);
  const resetEdits = useStudio((state) => state.resetEdits);
  const add = useStudio((state) => state.add);
  const listed = stacked(layers, edits).filter((layer) => !layer.fixed).reverse();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2">
        <Button variant="glass" className="h-13" onClick={() => onSelect(add("text"))}><Type aria-hidden />{t("Add text")}</Button>
        <Button variant="glass" className="h-13" onClick={() => onSelect(add("stamp"))}><Stamp aria-hidden />{t("Add a stamp")}</Button>
      </div>
      <Field label="On this card">
        <ul className="glass divide-y rounded-3xl">
          {listed.map((layer) => {
            const hidden = edits[layer.id]?.hidden ?? false;
            const name = t(layer.label);
            const Icon = hidden ? EyeOff : Eye;
            return (
              <li key={layer.id} className="flex items-center">
                <button type="button" disabled={hidden} onClick={() => onSelect(layer.id)} className={cn("min-h-13 min-w-0 flex-1 rounded-3xl px-4 py-2 text-left", hidden && "text-quiet line-through")}>
                  <span className="block font-medium">{name}</span>
                  {wordsOf(layer) && <span className="block truncate text-sm text-quiet">{wordsOf(layer)}</span>}
                </button>
                <Button variant="ghost" size="icon" aria-label={t(hidden ? "Show {layer}" : "Hide {layer}", { layer: name.toLowerCase() })} onClick={() => editLayer(layer.id, { hidden: !hidden })}>
                  <Icon aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      </Field>
      {Object.keys(edits).length > 0 && <Button variant="glass" onClick={resetEdits}>{t("Put every layer back")}</Button>}
    </div>
  );
}
