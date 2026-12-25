import { useId } from "react";
import { cn } from "cn";
import { HandleField } from "@/components/app/handle-field";
import { PosterImage } from "@/components/app/poster-image";
import { SegmentedControl } from "@/components/segmented-control";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { RatingStyle, Toggles } from "@/lib/card/types";
import { VOICE_IDS, VOICES, type VoiceId } from "@/lib/card/voices";
import type { FilmDetails } from "@/lib/film/types";
import { useStudio, type Subject } from "@/lib/store/studio";
import { t } from "@/lib/words";
import { Field } from "./field";

const DETAILS: { key: keyof Toggles; label: string }[] = [
  { key: "rating", label: "Rating" },
  { key: "date", label: "Date watched" },
  { key: "credits", label: "Director and credits" },
  { key: "rewatch", label: "Mark rewatches" },
  { key: "handle", label: "Username" },
];

export function TextPanel({ subject, details }: { subject: Subject; details: FilmDetails | null }) {
  const design = useStudio((state) => state.design);
  const update = useStudio((state) => state.update);
  const setWording = useStudio((state) => state.setWording);
  const id = useId();
  const logos = details?.logos ?? [];

  return (
    <div className="space-y-6">
      {subject.kind === "set" && (
        <Field label="Title">
          <Input aria-label={t("Card title")} value={design.words.title?.text ?? subject.title} maxLength={60} onChange={(event) => setWording("title", { text: event.target.value })} />
        </Field>
      )}
      <Field label="Lettering">
        <VoiceGrid current={design.voice} onPick={(voice) => update({ voice })} />
      </Field>
      {logos.length > 0 && (
        <Field label="Title from the film">
          <ul className="grid grid-cols-2 gap-2.5">
            <li>
              <button type="button" aria-pressed={design.logo === null} onClick={() => update({ logo: null })} className={cn("glass h-20 w-full rounded-2xl px-3 text-sm font-semibold", design.logo === null && "outline-2 outline-offset-2 outline-white")}>{t("Set in type")}</button>
            </li>
            {logos.map((src, i) => (
              <li key={src}>
                <button type="button" aria-label={`${t("Title from the film")} ${i + 1}`} aria-pressed={design.logo === src} onClick={() => update({ logo: src })} className={cn("glass flex h-20 w-full items-center justify-center rounded-2xl p-3", design.logo === src && "outline-2 outline-offset-2 outline-white")}>
                  <PosterImage src={src} title="" className="aspect-auto h-full rounded-none bg-transparent object-contain" />
                </button>
              </li>
            ))}
          </ul>
        </Field>
      )}
      <Field label="Rating style">
        <SegmentedControl
          block
          label={t("Rating style")}
          options={[{ value: "stars", label: "★★★½", ariaLabel: t("Stars") }, { value: "outlined", label: "★★★☆☆", ariaLabel: t("Stars out of five") }, { value: "number", label: "3.5", ariaLabel: t("Number") }]}
          value={design.rating}
          onValueChange={(rating) => update({ rating: rating as RatingStyle })}
        />
      </Field>
      <ul className="glass divide-y rounded-3xl px-4">
        {DETAILS.map(({ key, label }) => (
          <li key={key} className="flex min-h-13 items-center justify-between gap-4">
            <label htmlFor={`${id}-${key}`} className="flex-1 py-3">{t(label)}</label>
            <Switch id={`${id}-${key}`} checked={design.show[key]} onCheckedChange={(checked) => update({ show: { ...design.show, [key]: checked } })} />
          </li>
        ))}
      </ul>
      {design.show.handle && <HandleField />}
    </div>
  );
}

/** Every lettering style, each named in itself. */
export function VoiceGrid({ current, onPick }: { current: VoiceId | undefined; onPick: (voice: VoiceId) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-2.5">
      {VOICE_IDS.map((voice) => {
        const { name, css, weight, caps } = VOICES[voice];
        return (
          <li key={voice}>
            <button
              type="button"
              aria-pressed={current === voice}
              onClick={() => onPick(voice)}
              className={cn("glass h-14 w-full truncate rounded-2xl px-3 text-xl", caps && "uppercase", (voice === "wide" || voice === "roman") && "text-base", current === voice && "outline-2 outline-offset-2 outline-white")}
              style={{ fontFamily: css ? `var(${css})` : undefined, fontWeight: weight }}
            >
              {name}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
