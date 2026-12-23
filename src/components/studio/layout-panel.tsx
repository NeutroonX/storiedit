import { useCallback } from "react";
import { cn } from "cn";
import { CardCanvas } from "@/components/app/card-canvas";
import { SegmentedControl } from "@/components/segmented-control";
import type { Card } from "@/hooks/use-card";
import { useScene } from "@/hooks/use-scene";
import { useSettled } from "@/hooks/use-settled";
import { useT } from "@/hooks/use-t";
import { useVisible } from "@/hooks/use-visible";
import { FORMATS } from "@/lib/card/format";
import { TEMPLATES, templateIds, type TemplateId } from "@/lib/card/templates";
import type { FormatId } from "@/lib/card/types";
import { kindsFor, useStudio, type Subject } from "@/lib/store/studio";
import { Field } from "./field";

const THUMB = 400;

export function LayoutPanel({ subject, compose }: { subject: Subject; compose: Card["compose"] }) {
  const t = useT();
  const template = useStudio((state) => state.design.template);
  const format = useStudio((state) => state.design.format);
  const update = useStudio((state) => state.update);
  // Two dozen small cards need not follow every step of a slider.
  const settled = useSettled(compose);
  return (
    <div className="space-y-6">
      <Field label="Shape">
        <SegmentedControl
          block
          label={t("Card shape")}
          options={Object.values(FORMATS).map(({ id, name, use }) => ({ value: id, label: name, ariaLabel: `${t(use)}, ${name}` }))}
          value={format}
          onValueChange={(value) => update({ format: value as FormatId })}
        />
      </Field>
      <ul className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 lg:grid-cols-3">
        {kindsFor(subject).flatMap(templateIds).map((id) => (
          <li key={id} className="min-w-0">
            <Thumbnail id={id} format={format} compose={settled} active={template === id} onPick={() => update({ template: id })} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Thumbnail({ id, format, compose, active, onPick }: { id: TemplateId; format: FormatId; compose: Card["compose"]; active: boolean; onPick: () => void }) {
  const [ref, visible] = useVisible<HTMLButtonElement>("120px");
  const draw = useCallback(() => compose(id, format, THUMB), [compose, id, format]);
  const scene = useScene(visible ? draw : null, { background: true });
  const { w, h } = FORMATS[format];
  return (
    <button ref={ref} type="button" aria-pressed={active} onClick={onPick} className="block w-full rounded-2xl text-left">
      <span className={cn("block overflow-hidden rounded-2xl bg-surface outline-2 outline-offset-2 transition-[outline-color]", active ? "outline-white" : "outline-transparent")} style={{ aspectRatio: `${w} / ${h}` }}>
        {scene && <CardCanvas scene={scene} label="" resolution={THUMB} />}
      </span>
      <span className={cn("mt-2 block truncate text-sm font-medium", !active && "text-quiet")}>{TEMPLATES[id].name}</span>
    </button>
  );
}
