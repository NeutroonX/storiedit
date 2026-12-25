import { SegmentedControl } from "@/components/segmented-control";
import type { Card } from "@/hooks/use-card";
import { FORMATS } from "@/lib/card/format";
import { templateIds } from "@/lib/card/templates";
import type { FormatId } from "@/lib/card/types";
import { kindsFor, useStudio, type Subject } from "@/lib/store/studio";
import { t } from "@/lib/words";
import { Field } from "./field";
import { TemplateGrid } from "./template-grid";

export function LayoutPanel({ subject, compose }: { subject: Subject; compose: Card["compose"] }) {
  const format = useStudio((state) => state.design.format);
  const update = useStudio((state) => state.update);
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
      <TemplateGrid ids={kindsFor(subject).flatMap(templateIds)} compose={compose} className="grid-cols-3 gap-x-3 sm:grid-cols-4 lg:grid-cols-3" />
    </div>
  );
}
