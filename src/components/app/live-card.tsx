"use client";

import { useCallback } from "react";
import { cn } from "cn";
import { useScene } from "@/hooks/use-scene";
import { useT } from "@/hooks/use-t";
import { useVisible } from "@/hooks/use-visible";
import { composeScene } from "@/lib/card/scene";
import { PLAIN } from "@/lib/card/style";
import { filmCard, TEMPLATES, type FilmTemplateId } from "@/lib/card/templates";
import type { FilmSubject } from "@/lib/card/types";
import { CardCanvas } from "./card-canvas";

interface Props {
  subject: FilmSubject;
  tint: string;
  template: FilmTemplateId;
  /** Longest side it is drawn at, in real pixels. */
  detail?: number;
  className?: string;
}

/** A finished story card, drawn once it comes near the screen. `subject` must be memoised. */
export function LiveCard({ subject, tint, template, detail = 720, className }: Props) {
  const t = useT();
  const { locale } = t;
  const [ref, visible] = useVisible<HTMLDivElement>();
  const compose = useCallback(
    () => composeScene({ ...PLAIN, format: "story", tint, logo: null, handle: null, locale }, filmCard(template, subject), { detail }),
    [subject, tint, template, locale, detail],
  );
  const scene = useScene(visible ? compose : null, { background: true });
  return (
    <div ref={ref} className={cn("aspect-9/16 overflow-hidden rounded-3xl bg-surface", className)}>
      {scene && <CardCanvas scene={scene} label={t("{layout} card for {title}", { layout: TEMPLATES[template].name, title: subject.entry.title })} resolution={detail} />}
    </div>
  );
}
