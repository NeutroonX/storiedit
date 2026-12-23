import { BringToFront, EyeOff, ImageUp, RotateCcw, SendToBack, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/use-t";
import { NO_EDIT } from "@/lib/card/paint";
import type { Edits, Layer } from "@/lib/card/types";
import { useStudio } from "@/lib/store/studio";
import { CropFields } from "./art-panel";
import { Field, SliderField } from "./field";
import { CLASSICS, Swatches } from "./swatches";
import { VoiceGrid } from "./text-panel";

interface Props {
  layer: Layer;
  edits: Edits;
  tints: string[];
  onClose: () => void;
  /** Given for pictures that can be swapped. */
  onChangePicture: (() => void) | null;
}

/** Turns that differ by whole circles look the same; the slider shows the short way round. */
const shortTurn = (angle: number) => ((((angle + 180) % 360) + 360) % 360) - 180;

/** Everything that can be done to the selected layer. */
export function LayerPanel({ layer, edits, tints, onClose, onChangePicture }: Props) {
  const t = useT();
  const { editLayer, putBack, remove, setWording, update, design } = useStudio();
  const edit = edits[layer.id] ?? NO_EDIT;
  const wording = design.words[layer.id];
  const added = design.extras.some((extra) => extra.id === layer.id);
  const lettering = layer.type === "art" && layer.whole !== undefined;
  const picture = layer.type === "art" && !lettering;

  return (
    <section aria-label={t("{layer} layer", { layer: t(layer.label) })} className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight">{t(layer.label)}</h2>
        <Button variant="glass" size="icon" aria-label={t("Deselect layer")} onClick={onClose}><X aria-hidden /></Button>
      </div>

      {onChangePicture && <Button className="w-full" onClick={onChangePicture}><ImageUp aria-hidden />{t("Change picture")}</Button>}
      {lettering && <Button variant="glass" className="w-full" onClick={() => update({ logo: null })}>{t("Set the title in type")}</Button>}
      {layer.type === "text" && (
        <>
          <Field label="Words">
            <textarea
              aria-label={t("Words")}
              rows={2}
              maxLength={1200}
              value={wording?.text ?? layer.lines.map((line) => line.text).join(" ")}
              onChange={(event) => setWording(layer.id, { text: event.target.value })}
              className="glass w-full resize-y rounded-2xl px-4 py-3 text-base"
            />
          </Field>
          <Field label="Lettering"><VoiceGrid current={wording?.voice} onPick={(voice) => setWording(layer.id, { voice })} /></Field>
        </>
      )}

      {!picture && (
        <Field label="Colour">
          <Swatches colours={[...tints.slice(0, 3), ...CLASSICS]} current={edit.color ?? (layer.type === "art" ? null : layer.color)} onPick={(color) => editLayer(layer.id, { color }, "color")} />
        </Field>
      )}
      <SliderField label="Size" min={15} max={400} value={edit.scale * 100} onChange={(value) => editLayer(layer.id, { scale: value / 100 }, "scale")} />
      <SliderField label="Tilt" min={-180} max={180} unit="°" value={shortTurn((layer.rotate ?? 0) + (edit.rotate ?? 0))} onChange={(value) => editLayer(layer.id, { rotate: value - (layer.rotate ?? 0) }, "rotate")} />
      <SliderField label="Opacity" min={5} max={100} value={(edit.opacity ?? 1) * 100} onChange={(value) => editLayer(layer.id, { opacity: value / 100 }, "opacity")} />
      {picture && <CropFields layer={layer} edits={edits} />}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="glass" aria-pressed={edit.depth === 1} onClick={() => editLayer(layer.id, { depth: 1 })}><BringToFront aria-hidden />{t("To front")}</Button>
        <Button variant="glass" aria-pressed={edit.depth === -1} onClick={() => editLayer(layer.id, { depth: -1 })}><SendToBack aria-hidden />{t("To back")}</Button>
        <Button
          variant="glass"
          onClick={() => {
            if (added) remove(layer.id);
            else editLayer(layer.id, { hidden: true });
            onClose();
          }}
        >
          {added ? <Trash2 aria-hidden /> : <EyeOff aria-hidden />}
          {t(added ? "Delete" : "Hide")}
        </Button>
        <Button variant="glass" onClick={() => putBack(layer.id)}><RotateCcw aria-hidden />{t("Put back")}</Button>
      </div>
    </section>
  );
}
