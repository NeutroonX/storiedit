import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/use-t";
import { previewArt } from "@/lib/card/art";
import { gradeOf, LOOKS, relook, sameGrade, type Grade, type LookId } from "@/lib/engine/grade";
import type { Message } from "@/lib/i18n";
import { useStudio } from "@/lib/store/studio";
import { SliderField } from "./field";
import { Swatches } from "./swatches";

type Knob = Exclude<keyof Grade, "shadow" | "light">;
const KNOBS: { key: Knob; label: Message; min: number }[] = [
  { key: "exposure", label: "Brightness", min: -100 },
  { key: "contrast", label: "Contrast", min: -100 },
  { key: "saturation", label: "Colour strength", min: -100 },
  { key: "warmth", label: "Warmth", min: -100 },
  { key: "grain", label: "Film grain", min: 0 },
  { key: "vignette", label: "Dark corners", min: 0 },
  { key: "fade", label: "Faded blacks", min: 0 },
  { key: "blur", label: "Blur", min: 0 },
  { key: "fringe", label: "Colour fringe", min: 0 },
  { key: "halftone", label: "Print dots", min: 0 },
  { key: "duotone", label: "Two colours", min: 0 },
];

/** How the card's main picture is developed. */
export function LookPanel({ src, tints }: { src: string | null; tints: string[] }) {
  const t = useT();
  const grade = useStudio((state) => state.design.grade);
  const current = useStudio((state) => state.design.look);
  const update = useStudio((state) => state.update);
  const set = (patch: Partial<Grade>, merge: string) => update({ grade: { ...grade, ...patch } }, `grade-${merge}`);

  return (
    <div className="space-y-6">
      <ul className="grid grid-cols-4 gap-x-2.5 gap-y-4">
        {(Object.keys(LOOKS) as LookId[]).map((id) => {
          const look = gradeOf(id);
          const active = id === current;
          return (
            <li key={id} className="min-w-0">
              <button type="button" aria-pressed={active} onClick={() => update({ look: id, grade: relook(grade, current, id) })} className="block w-full rounded-2xl text-left">
                <LookSample src={src} grade={look} className={active ? "outline-white" : "outline-transparent"} />
                <span className={cn("mt-1.5 block truncate text-xs font-medium", !active && "text-quiet")}>{LOOKS[id].name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="space-y-5 border-t pt-6">
        {KNOBS.map(({ key, label, min }) => <SliderField key={key} label={label} min={min} max={100} value={grade[key] * 100} onChange={(value) => set({ [key]: value / 100 }, key)} />)}
        {grade.duotone > 0 && (
          <>
            <p className="text-sm text-quiet">{t("Shadows")}</p>
            <Swatches colours={["#000000", "#1b1036", "#2a1608", "#0c2a33"]} current={grade.shadow} onPick={(shadow) => set({ shadow }, "shadow")} />
            <p className="text-sm text-quiet">{t("Highlights")}</p>
            <Swatches colours={["#ffffff", ...tints.slice(0, 4)]} current={grade.light} onPick={(light) => set({ light }, "light")} />
          </>
        )}
        {!sameGrade(grade, gradeOf(current)) && <Button variant="glass" onClick={() => update({ grade: gradeOf(current) })}>{t("Undo my adjustments")}</Button>}
      </div>
    </div>
  );
}

function LookSample({ src, grade, className }: { src: string | null; grade: Grade; className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { data } = useQuery({ queryKey: ["look", src, grade], queryFn: () => previewArt(src!, grade), enabled: src !== null, gcTime: 60_000, structuralSharing: false });
  useEffect(() => {
    if (!data || !canvas.current) return;
    canvas.current.width = data.width;
    canvas.current.height = data.height;
    canvas.current.getContext("2d")!.drawImage(data, 0, 0);
  }, [data, src]);
  return <canvas key={src} ref={canvas} aria-hidden className={cn("block aspect-square w-full rounded-2xl bg-surface object-cover outline-2 outline-offset-2 transition-[outline-color]", className)} />;
}
