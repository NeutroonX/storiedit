import { X } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/hooks/use-t";
import type { CardFrame } from "@/lib/card/types";
import { useStudio } from "@/lib/store/studio";
import { Field, SliderField } from "./field";
import { CLASSICS, Swatches } from "./swatches";

const FIRST_FRAME: CardFrame = { width: 44, radius: 48, color: "#f1ece1" };

export function ColourPanel({ tints }: { tints: string[] }) {
  const t = useT();
  const { design, update, looks, saveLook, applyLook, removeLook } = useStudio();
  const [name, setName] = useState("");
  const id = useId();
  const { frame } = design;
  const current = design.tint ?? tints[0];
  const setFrame = (patch: Partial<CardFrame>, merge: string) => frame && update({ frame: { ...frame, ...patch } }, `frame-${merge}`);

  return (
    <div className="space-y-7">
      <Field label="From this film">
        <Swatches fixed colours={tints} current={current} onPick={(tint) => update({ tint: tint === tints[0] ? null : tint }, "tint")} />
      </Field>
      <Field label="Any film">
        <Swatches colours={CLASSICS} current={current} onPick={(tint) => update({ tint }, "tint")} />
      </Field>

      <div className="glass space-y-5 rounded-3xl p-4">
        <div className="flex items-center justify-between">
          <label htmlFor={id} className="flex-1 font-semibold">{t("Frame around the card")}</label>
          <Switch id={id} checked={frame !== null} onCheckedChange={(on) => update({ frame: on ? FIRST_FRAME : null })} />
        </div>
        {frame && (
          <>
            <SliderField label="Width" min={8} max={160} unit="" value={frame.width} onChange={(width) => setFrame({ width }, "width")} />
            <SliderField label="Rounding" min={0} max={200} unit="" value={frame.radius} onChange={(radius) => setFrame({ radius }, "radius")} />
            <Swatches colours={[FIRST_FRAME.color, "#000000", "#ffffff", ...tints.slice(0, 3)]} current={frame.color} onPick={(color) => setFrame({ color }, "color")} />
          </>
        )}
      </div>

      <Field label="Saved styles">
        {looks.length > 0 && (
          <ul className="glass mb-3 divide-y rounded-3xl">
            {looks.map((look) => (
              <li key={look.name} className="flex items-center">
                <button type="button" onClick={() => applyLook(look)} className="flex min-h-13 flex-1 items-center gap-3 rounded-3xl px-4 text-left font-medium">
                  <span aria-hidden className="size-6 rounded-full border border-white/25" style={{ backgroundColor: look.tint ?? tints[0] }} />
                  {look.name}
                </button>
                <Button variant="ghost" size="icon" aria-label={t("Delete {name}", { name: look.name })} onClick={() => removeLook(look.name)}><X aria-hidden /></Button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return;
            saveLook(name.trim());
            setName("");
          }}
        >
          <Input value={name} maxLength={24} onChange={(event) => setName(event.target.value)} aria-label={t("Name for this style")} placeholder={t("Name this style")} />
          <Button type="submit" variant="glass" className="h-12" disabled={!name.trim()}>{t("Save")}</Button>
        </form>
        <p className="mt-2.5 text-sm text-quiet">{t("Keeps the lettering, colour, look and frame for your next card.")}</p>
      </Field>
    </div>
  );
}
