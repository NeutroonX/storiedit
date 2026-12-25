import { useId, useState } from "react";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { excerpt, LONGEST_REVIEW, type ReviewLength } from "@/lib/film/excerpt";
import { useStudio } from "@/lib/store/studio";
import { t } from "@/lib/words";

/** Whether the card shows a review, how much of it, and its words. */
export function ReviewField({ review }: { review: string | null }) {
  const shown = useStudio((state) => state.design.show.review);
  const length = useStudio((state) => state.design.length);
  const own = useStudio((state) => state.design.words.quote?.text);
  const update = useStudio((state) => state.update);
  const showReview = useStudio((state) => state.showReview);
  const setWording = useStudio((state) => state.setWording);
  const [editing, setEditing] = useState(false);
  const id = useId();
  const long = review !== null && excerpt(review) !== review;
  const written = review !== null || own !== undefined;
  const open = editing || !written;

  return (
    <div className="glass space-y-4 rounded-3xl p-4">
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="flex-1 font-semibold">{t(review ? "Show my review" : "Add a review")}</label>
        <Switch id={id} checked={shown} onCheckedChange={showReview} />
      </div>
      {shown && long && own === undefined && (
        <SegmentedControl
          block
          label={t("How much of the review")}
          options={[{ value: "short", label: t("Short") }, { value: "medium", label: t("Medium") }, { value: "full", label: t("Full") }]}
          value={length}
          onValueChange={(value) => update({ length: value as ReviewLength })}
        />
      )}
      {shown && open && (
        <textarea
          aria-label={t("Words of the review")}
          rows={4}
          maxLength={LONGEST_REVIEW}
          placeholder={t("What did you think of it?")}
          value={own ?? excerpt(review, length) ?? ""}
          onChange={(event) => setWording("quote", { text: event.target.value })}
          className="glass w-full resize-y rounded-2xl px-4 py-3 text-base leading-relaxed"
        />
      )}
      {shown && written && (
        <div className="flex flex-wrap gap-2">
          {review !== null && <Button variant="glass" className="h-10 text-sm" onClick={() => setEditing(!editing)}>{t(editing ? "Done" : "Edit the words")}</Button>}
          {own !== undefined && <Button variant="ghost" className="h-10 text-sm" onClick={() => setWording("quote", { text: undefined })}>{t("Start over")}</Button>}
        </div>
      )}
      {shown && long && length === "full" && own === undefined && excerpt(review, "full") !== review && (
        <p className="text-sm text-quiet">{t("The review is longer than a card can hold, so its last part is left out.")}</p>
      )}
    </div>
  );
}
