import { SegmentedControl } from "@/components/segmented-control";
import type { Card } from "@/hooks/use-card";
import { FORMATS } from "@/lib/card/format";
import { stylesFor, templateIds } from "@/lib/card/templates";
import type { FormatId } from "@/lib/card/types";
import { useStudio, type Subject } from "@/lib/store/studio";
import { t } from "@/lib/words";
import { Field } from "./field";
import { ReviewField } from "./review-field";
import { TemplateGrid } from "./template-grid";

export function LayoutPanel({ subject, compose }: { subject: Subject; compose: Card["compose"] }) {
  const format = useStudio((state) => state.design.format);
  const shown = useStudio((state) => state.design.show.review);
  const own = useStudio((state) => state.design.words.quote?.text);
  const update = useStudio((state) => state.update);
  const film = subject.kind === "film" ? subject.entry : null;
  const groups = film ? stylesFor(shown, Boolean(own ?? film.review)) : [{ name: "Styles", ids: templateIds("set") }];
  return (
    <div className="space-y-6">
      {film && <ReviewField review={film.review} />}
      <Field label="Shape">
        <SegmentedControl
          block
          label={t("Card shape")}
          options={Object.values(FORMATS).map(({ id, name, use }) => ({ value: id, label: name, ariaLabel: `${t(use)}, ${name}` }))}
          value={format}
          onValueChange={(value) => update({ format: value as FormatId })}
        />
      </Field>
      {groups.map(({ name, ids }) => (
        <section key={name}>
          <h2 className="mb-3 font-semibold">{t(name)}</h2>
          <TemplateGrid ids={ids} compose={compose} label={t(name)} />
        </section>
      ))}
    </div>
  );
}
