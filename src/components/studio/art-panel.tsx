import { ArrowLeft, ClipboardPaste, Film, ImagePlus, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "cn";
import { PosterImage } from "@/components/app/poster-image";
import { TmdbKeyPrompt } from "@/components/app/tmdb-key";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import type { Card } from "@/hooks/use-card";
import { useFilm } from "@/hooks/use-film";
import type { Edits, Layer } from "@/lib/card/types";
import type { DiaryEntry } from "@/lib/film/types";
import { isMade } from "@/lib/card/made/name";
import { isLocal } from "@/lib/card/source";
import { showsPoster, showsStill, TEMPLATES } from "@/lib/card/templates";
import { creditOf } from "@/lib/film/entry";
import { isPhoto, savePhoto } from "@/lib/photos";
import { useStudio, type Subject } from "@/lib/store/studio";
import { explain, t } from "@/lib/words";
import { Field, SliderField } from "./field";
import { FilmSearch } from "./film-search";
import { BackgroundPicker, CoverPicker } from "./made-picker";

/** Which picture of the card is being chosen: a film's poster or background, or one film of a set. */
export type Slot = { kind: "poster" } | { kind: "still" } | { kind: "film"; id: string };

interface Props {
  subject: Subject;
  card: Card;
  slot: Slot;
  onSlot: (slot: Slot) => void;
  background: Layer | undefined;
  edits: Edits;
}

export function ArtPanel({ subject, card, slot, onSlot, background, edits }: Props) {
  const template = useStudio((state) => state.design.template);
  const treatment = useStudio((state) => state.design.treatment);
  const update = useStudio((state) => state.update);
  const setFilmPoster = useStudio((state) => state.setFilmPoster);
  const ground = useStudio((state) => state.design.ground);
  const grade = useStudio((state) => state.design.grade);
  const file = useRef<HTMLInputElement>(null);
  /** Another film whose pictures are being borrowed; "search" while choosing it. */
  const [other, setOther] = useState<DiaryEntry | "search" | null>(null);

  const set = subject.kind === "set";
  const film = set ? (card.films.find((item) => slot.kind === "film" && item.id === slot.id) ?? card.films[0]) : subject.entry;
  const borrowed = other !== null && other !== "search" ? other : null;
  const { data: details, isPending } = useFilm(borrowed ?? film);
  const hasPoster = showsPoster(template);
  const behind = slot.kind === "still" || !hasPoster;
  const current = behind ? (ground ?? (set ? null : card.still)) : set ? film.poster : card.poster;

  const choose = useCallback(
    (src: string, merge?: string) => {
      // Where a layout has no still, only the drawn layer can stand behind the posters, and it takes any picture.
      if (behind) update(!showsStill(template) || isMade(src) ? { ground: src } : { still: src, ground: null }, merge);
      else if (set) setFilmPoster(film.id, src, merge);
      else update({ poster: src }, merge);
    },
    [set, film.id, behind, template, setFilmPoster, update],
  );
  const take = useCallback(
    async (picked: Blob) => {
      try {
        choose(await savePhoto(picked));
      } catch (error) {
        toast.error(explain(error));
      }
    },
    [choose],
  );

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const image = [...(event.clipboardData?.files ?? [])].find((item) => item.type.startsWith("image/"));
      if (image) void take(image);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [take]);

  const pasteImage = async () => {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((name) => name.startsWith("image/"));
        if (type) return take(await item.getType(type));
      }
      toast(t("There is no picture on the clipboard."));
    } catch {
      toast(t("Copy a picture, then press Ctrl+V or ⌘V here."));
    }
  };

  if (other === "search") {
    return (
      <div className="space-y-4">
        <BackButton onClick={() => setOther(null)} />
        <FilmSearch compact onPick={setOther} />
      </div>
    );
  }

  const posters = details?.posters.length ? details.posters : film.poster && !isLocal(film.poster) && !borrowed ? [film.poster] : [];
  const stills = details?.backdrops ?? [];
  const groups = [
    { label: "Posters", sources: posters, wide: false },
    { label: "Stills", sources: stills, wide: true },
  ] as const;

  const inside = [...new Set([...(current && isPhoto(current) ? [current] : []), ...stills, ...posters])].slice(0, 12);

  return (
    <div className="space-y-6">
      {!borrowed && hasPoster && (
        <SegmentedControl
          block
          size="lg"
          label={t("Picture to change")}
          options={[{ value: "front", label: t(set ? "Posters" : "Poster") }, { value: "behind", label: t("Background") }]}
          value={behind ? "behind" : "front"}
          onValueChange={(value) => onSlot(value === "behind" ? { kind: "still" } : set ? { kind: "film", id: film.id } : { kind: "poster" })}
        />
      )}
      {!borrowed && !hasPoster && <p className="text-sm text-quiet">{t("{style} shows one picture, the background. For a poster, pick a style under “With the poster”.", { style: TEMPLATES[template].name })}</p>}
      {borrowed ? (
        <div className="flex items-center gap-2">
          <BackButton onClick={() => setOther(null)} />
          <h2 className="min-w-0 truncate font-semibold">{borrowed.title}</h2>
        </div>
      ) : set && !behind && (
        <Field label="Film">
          <ul className="no-scrollbar -mx-1 flex gap-2.5 overflow-x-auto p-1">
            {card.films.map((item) => (
              <li key={item.id} className="w-14 shrink-0">
                <button type="button" aria-label={item.title} aria-pressed={item.id === film.id} onClick={() => onSlot({ kind: "film", id: item.id })} className={cn("block w-full rounded-xl", item.id === film.id ? "outline-2 outline-offset-2 outline-white" : "opacity-60")}>
                  <PosterImage src={item.poster} title="" detail={240} className="rounded-xl" />
                </button>
              </li>
            ))}
          </ul>
        </Field>
      )}

      <div>
        <input
          ref={file}
          type="file"
          accept="image/*"
          aria-label={t("Photo from this device")}
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            const picked = event.target.files?.[0];
            event.target.value = "";
            if (picked) void take(picked);
          }}
        />
        <div className="grid grid-cols-3 gap-2">
          <SourceButton icon={ImagePlus} label="Upload" onClick={() => file.current?.click()} />
          <SourceButton icon={ClipboardPaste} label="Paste" onClick={pasteImage} />
          <SourceButton icon={Film} label="Other film" onClick={() => setOther("search")} />
        </div>
        <p className="mt-2.5 text-sm text-quiet">{t("Your own pictures stay on this device.")}</p>
      </div>

      {current && isPhoto(current) && (
        <Field label="Yours">
          <PosterImage src={current} title="" className={cn("w-1/3 outline-2 outline-offset-2 outline-white", behind && "aspect-video w-1/2")} />
        </Field>
      )}
      {ground && behind && <Button variant="glass" className="w-full" onClick={() => update({ ground: null })}>{t("Use the layout's own background")}</Button>}
      {!behind && posters.length > 0 && <Pictures {...groups[0]} current={current} onPick={choose} />}
      {!behind && <CoverPicker key={film.id} label="Designed for this film" current={current} tints={card.tints} title={(borrowed ?? film).title} credit={creditOf(borrowed ?? film, details)} pictures={inside} onPick={choose} />}
      {stills.length > 0 && <Pictures {...groups[1]} current={current} onPick={choose} />}
      {behind && <BackgroundPicker label="Drawn backgrounds" current={current} tints={card.tints} onPick={choose} />}
      {behind && posters.length > 0 && <Pictures {...groups[0]} current={current} onPick={choose} />}
      <TmdbKeyPrompt />
      {!isPending && !posters.length && !stills.length && <p className="text-quiet">{t("No artwork was found for this film. Upload your own, or borrow from another film.")}</p>}

      {behind && background?.type === "art" && (
        <div className="space-y-5 border-t pt-6">
          <Field label="Background style">
            <SegmentedControl
              block
              label={t("Background style")}
              options={[{ value: "auto", label: t("Auto") }, { value: "plain", label: t("Clear") }, { value: "tinted", label: t("Tinted") }, { value: "soft", label: t("Blurred") }]}
              value={treatment ?? "auto"}
              onValueChange={(value) => update({ treatment: value === "auto" ? null : (value as "plain" | "tinted" | "soft") })}
            />
          </Field>
          <SliderField label="Blur" min={0} max={100} value={grade.blur * 100} onChange={(value) => update({ grade: { ...grade, blur: value / 100 } }, "grade-blur")} />
          <CropFields layer={background} edits={edits} />
        </div>
      )}
    </div>
  );
}

/** Rows shown before "Show all", so what follows is not a long way down. */
const FIRST_ROWS = 2;

function Pictures({ label, sources, wide, current, onPick }: { label: "Posters" | "Stills"; sources: string[]; wide: boolean; current: string | null; onPick: (src: string) => void }) {
  const [all, setAll] = useState(false);
  const first = FIRST_ROWS * (wide ? 2 : 3);
  const listed = all ? sources : sources.filter((src, i) => i < first || src === current);
  return (
    <Field label={label}>
      <ul className={cn("grid gap-3", wide ? "grid-cols-2" : "grid-cols-3")}>
        {listed.map((src) => (
          <li key={src}>
            <button type="button" aria-label={`${t(label)} ${sources.indexOf(src) + 1}`} aria-pressed={src === current} onClick={() => onPick(src)} className={cn("block w-full rounded-2xl", src === current && "outline-2 outline-offset-2 outline-white")}>
              <PosterImage src={src} title="" className={wide ? "aspect-video" : undefined} />
            </button>
          </li>
        ))}
      </ul>
      {listed.length < sources.length && <Button variant="ghost" className="mt-2 -ml-5" onClick={() => setAll(true)}>{t("Show all {n}", { n: sources.length })}</Button>}
    </Field>
  );
}

function SourceButton({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <Button variant="glass" className="h-auto flex-col gap-1.5 rounded-2xl py-3.5" onClick={onClick}>
      <Icon aria-hidden />
      {t(label)}
    </Button>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return <Button variant="glass" size="icon" aria-label={t("Back to this film")} onClick={onClick}><ArrowLeft aria-hidden /></Button>;
}

export function CropFields({ layer, edits }: { layer: Extract<Layer, { type: "art" }>; edits: Edits }) {
  const editLayer = useStudio((state) => state.editLayer);
  const crop = edits[layer.id]?.crop ?? layer.crop;
  const change = (key: keyof typeof crop) => (value: number) => editLayer(layer.id, { crop: { ...crop, [key]: value / 100 } }, `crop-${key}`);
  return (
    <>
      <SliderField label="Left to right" min={0} max={100} value={crop.x * 100} onChange={change("x")} />
      <SliderField label="Top to bottom" min={0} max={100} value={crop.y * 100} onChange={change("y")} />
      <SliderField label="Zoom" min={100} max={300} value={crop.zoom * 100} onChange={change("zoom")} />
    </>
  );
}
