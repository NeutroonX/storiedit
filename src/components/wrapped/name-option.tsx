"use client";

import { InlineEdit } from "@/components/inline-edit";
import { SegmentedControl } from "@/components/segmented-control";
import { useWho } from "@/hooks/use-who";
import { useLibrary } from "@/lib/store/library";
import { SIGNS, useSettings, type Signs } from "@/lib/store/settings";
import { t } from "@/lib/words";

/** Whose year it is, and how the slides say so: by name, by username or by both. The name can be typed over. */
export function NameOption() {
  const found = useLibrary((state) => state.library?.name) ?? "";
  const { signs, setSigns, name, setName } = useSettings();
  const { username } = useWho();
  return (
    <div>
      <p className="text-sm text-quiet">{t("A year in film by")}</p>
      {/* As tall with one line as with two, so that nothing below it moves. */}
      <div className="mt-1 flex h-18 flex-col justify-center text-3xl font-semibold tracking-tight">
        {signs !== "username" && (
          <div><InlineEdit label={t("Your name")} value={name ?? found} placeholder={t("Your name")} maxLength={30} onValueChange={setName} /></div>
        )}
        {signs !== "name" && username && (signs === "both" ? <p className="mt-0.5 text-base font-normal tracking-normal text-quiet">@{username}</p> : <p>@{username}</p>)}
      </div>
      <SegmentedControl
        block
        size="lg"
        className="mt-3"
        label={t("Shown on every slide")}
        value={signs}
        onValueChange={(value) => setSigns(value as Signs)}
        options={(Object.keys(SIGNS) as Signs[]).map((id) => ({ value: id, label: t(SIGNS[id]) }))}
      />
    </div>
  );
}
