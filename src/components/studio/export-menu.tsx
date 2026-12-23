import { Film, ImageDown, Link2, Share, Square, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Card } from "@/hooks/use-card";
import { canRecord, download, renderMp4, renderPng, shareOrSave } from "@/lib/card/export";
import type { Edits } from "@/lib/card/types";
import { holdsPhoto } from "@/lib/card/made/name";
import { encodeCard } from "@/lib/card/share-link";
import { excerpt } from "@/lib/film/excerpt";
import { slugify } from "@/lib/film/slug";
import { useStudio, type Subject } from "@/lib/store/studio";
import { report, track } from "@/lib/telemetry/track";
import { explain, t } from "@/lib/words";

interface Props {
  name: string;
  subject: Subject;
  card: Card;
  edits: Edits;
  disabled: boolean;
}

export function ExportMenu({ name, subject, card, edits, disabled }: Props) {
  const [progress, setProgress] = useState<number | null>(null);
  const recording = useRef<AbortController | null>(null);
  const design = useStudio((state) => state.design);
  const file = `${slugify(name) || "card"}-${design.format}`;
  useEffect(() => () => recording.current?.abort(), []);

  /** The preview is only as sharp as the screen, so saving draws the card again at full size. */
  const finished = async () => ({ ...(await card.compose(design.template, design.format)), edits });

  const attempt = async (label: string, work: () => Promise<void>) => {
    try {
      await work();
      track("action", label);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      report(error, label);
      toast.error(explain(error));
    }
  };

  const saveImage = async () => {
    download(await renderPng(await finished()), `${file}.png`);
    toast.success(t("Image saved"));
  };

  const share = async () => {
    const image = new File([await renderPng(await finished())], `${file}.png`, { type: "image/png" });
    if ((await shareOrSave([image])) === "saved") toast.success(t("Sharing is not available here, so the image was saved"));
  };

  const saveVideo = async () => {
    const controller = new AbortController();
    recording.current = controller;
    setProgress(0);
    try {
      download(await renderMp4([await finished()], setProgress, controller.signal), `${file}.mp4`);
      toast.success(t("Video saved"));
    } finally {
      setProgress(null);
      recording.current = null;
    }
  };

  const copyLink = async () => {
    const { details, tint, poster, still, logo } = card;
    const { template, format, voice, show, rating, treatment, grade, frame, words, extras, ground, watermark } = design;
    const films = subject.kind === "film" ? [{ ...subject.entry, poster }] : card.films;
    if ([still, ...films.map((film) => film.poster)].some(holdsPhoto)) {
      throw new Error("A link cannot carry your own photo. Share the image instead.");
    }
    const code = encodeCard({
      template, format, voice, tint, show, rating, treatment, grade, frame, words, extras, ground, watermark, logo, edits,
      handle: card.handle,
      title: name,
      films: films.map((film) => ({ t: film.title, y: film.year, r: film.rating, p: film.poster })),
      film: subject.kind === "film"
        ? {
            still,
            quote: excerpt(subject.entry.review)?.slice(0, 1200) ?? null,
            watchedOn: subject.entry.watchedOn,
            rewatch: subject.entry.rewatch,
            directors: details?.directors.slice(0, 3) ?? [],
            cast: details?.cast.slice(0, 6) ?? [],
            genres: details?.genres.slice(0, 3) ?? [],
            runtime: details?.runtime ?? null,
            tagline: details?.tagline ?? null,
          }
        : null,
    });
    await navigator.clipboard.writeText(`${location.origin}/s?c=${code}`);
    toast.success(t("Link copied. Anyone who has it can see this card."));
  };

  if (progress !== null) {
    return (
      <Button variant="light" role="status" aria-label={t("Recording {percent}%", { percent: Math.round(progress * 100) })} title={t("Stop")} onClick={() => recording.current?.abort()}>
        <Square aria-hidden className="size-3.5" fill="currentColor" />
        <span className="w-10 tabular-nums">{Math.round(progress * 100)}%</span>
      </Button>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button disabled={disabled}>{t("Export")}</Button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-2" aria-label={t("Export")}>
        <Action icon={Share} label="Share" onSelect={() => attempt("Shared a card", share)} />
        <Action icon={ImageDown} label="Save image" onSelect={() => attempt("Saved an image", saveImage)} />
        {canRecord() && <Action icon={Film} label="Save video" onSelect={() => attempt("Saved a video", saveVideo)} />}
        <Action icon={Link2} label="Copy link" onSelect={() => attempt("Copied a link", copyLink)} />
      </PopoverContent>
    </Popover>
  );
}

function Action({ icon: Icon, label, onSelect }: { icon: LucideIcon; label: string; onSelect: () => void }) {
  return (
    <PopoverClose onClick={onSelect} className="flex min-h-13 w-full items-center gap-3.5 rounded-2xl px-3.5 text-left font-medium transition-colors hover:bg-raised">
      <Icon aria-hidden className="size-5" />
      {t(label)}
    </PopoverClose>
  );
}
