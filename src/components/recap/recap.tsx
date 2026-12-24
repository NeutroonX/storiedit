"use client";

import { Film, ImageDown, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "cn";
import { CardCanvas } from "@/components/app/card-canvas";
import { Chip } from "@/components/app/chip";
import { Footer } from "@/components/app/footer";
import { TopBar } from "@/components/app/top-bar";
import { NoDiary } from "@/components/app/no-diary";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAllDetails } from "@/hooks/use-all-details";
import { useWithPosters } from "@/hooks/use-card";
import { useScene } from "@/hooks/use-scene";
import { useHandle } from "@/hooks/use-handle";
import { useRoom, useTints } from "@/hooks/use-tints";
import { canRecord, download, renderMp4, renderPng } from "@/lib/card/export";
import { FORMATS } from "@/lib/card/format";
import { composeScene } from "@/lib/card/scene";
import { PLAIN } from "@/lib/card/style";
import { recapSlides, type RecapSlide } from "@/lib/card/templates/recap";
import type { FormatId } from "@/lib/card/types";
import { slugify } from "@/lib/film/slug";
import { periodsOf, recapOf, type Period } from "@/lib/film/stats";
import { filmKey, type Library } from "@/lib/film/types";
import { useLibrary } from "@/lib/store/library";
import { report as reportFault, track } from "@/lib/telemetry/track";
import { explain, t } from "@/lib/words";

export function Recap() {
  const { library, ready } = useLibrary();
  if (!ready) return <main aria-busy className="min-h-dvh" />;
  if (!library) return <NoDiary title="Your films, counted" text="Open a diary to turn it into a recap. An export ZIP covers every year." />;
  return <OpenRecap library={library} />;
}

function OpenRecap({ library }: { library: Library }) {
  const { entries, username } = library;
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const periods = useMemo(() => {
    const all = periodsOf(entries, today);
    return all.filter((period) => entries.some((entry) => entry.watchedOn && entry.watchedOn >= period.from && entry.watchedOn <= period.to));
  }, [entries, today]);
  const [label, setLabel] = useState(periods[0]?.label);
  // Kept here, so that it holds while looking through the years.
  const [watermark, setWatermark] = useState(PLAIN.watermark);
  const period = periods.find((item) => item.label === label) ?? periods[0];

  if (!period) {
    return <NoDiary title="No dates to count" text="None of the films in this diary have a watch date. Open another one." />;
  }
  return <PeriodRecap key={period.label} library={library} username={username} period={period} periods={periods} onPeriod={setLabel} watermark={watermark} onWatermark={setWatermark} />;
}

interface PeriodProps {
  library: Library;
  username: string;
  period: Period;
  periods: Period[];
  onPeriod: (label: string) => void;
  watermark: boolean;
  onWatermark: (shown: boolean) => void;
}

function PeriodRecap({ library, username, period, periods, onPeriod, watermark, onWatermark }: PeriodProps) {
  const watermarkId = useId();
  const handle = useHandle();
  const periodName = period.label;
  const { details, progress, load, stop } = useAllDetails();
  const [format, setFormat] = useState<FormatId>("story");
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const recorder = useRef<AbortController | null>(null);
  useEffect(() => () => recorder.current?.abort(), []);

  const counted = useMemo(() => recapOf(library.entries, period, details), [library, period, details]);
  const top = useWithPosters(counted.top);
  const slides = useMemo(() => recapSlides({ ...counted, top }), [counted, top]);
  const [tint] = useTints(top[0]?.poster);
  useRoom(tint, top[0]?.poster);

  const compose = useCallback(
    (slide: RecapSlide, detail?: number) => composeScene({ ...PLAIN, format, tint, logo: null, handle, watermark }, slide.build, { detail }),
    [format, tint, handle, watermark],
  );
  const index = Math.min(current, slides.length - 1);
  const slide = slides[index];
  const scene = useScene(useCallback(() => compose(slide, 1440), [compose, slide]));
  const next = useCallback(() => {
    if (index < slides.length - 1) setCurrent(index + 1);
    else setPlaying(false);
  }, [index, slides.length]);

  const file = `${slugify(`${username} ${period.label}`)}-recap`;
  const report = (error: unknown) => {
    if (error instanceof DOMException && error.name === "AbortError") return;
    reportFault(error, "Saving a recap");
    toast.error(explain(error));
  };

  const saveImages = async () => {
    setSaving(true);
    try {
      const { zip } = await import("fflate");
      const images: [string, Uint8Array][] = [];
      // One at a time. Side by side they take just as long, freeze the page for longer and hold every full-size canvas at once.
      for (const [i, item] of slides.entries()) {
        const png = await renderPng(await compose(item));
        images.push([`${String(i + 1).padStart(2, "0")}-${item.id}.png`, new Uint8Array(await png.arrayBuffer())]);
      }
      // PNG is already compressed, so the archive only stores.
      const bytes = await new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) =>
        zip(Object.fromEntries(images), { level: 0 }, (error, data) => (error ? reject(error) : resolve(data as Uint8Array<ArrayBuffer>))),
      );
      download(new Blob([bytes], { type: "application/zip" }), `${file}.zip`);
      track("action", "Saved recap images");
      toast.success(t("{n} images saved", { n: images.length }));
    } catch (error) {
      report(error);
    } finally {
      setSaving(false);
    }
  };

  const saveVideo = async () => {
    const controller = (recorder.current = new AbortController());
    setRecording(0);
    try {
      const scenes = await Promise.all(slides.map((item) => compose(item)));
      download(await renderMp4(scenes, setRecording, controller.signal), `${file}.mp4`);
      track("action", "Saved a recap video");
      toast.success(t("Video saved"));
    } catch (error) {
      report(error);
    } finally {
      setRecording(null);
    }
  };

  const inPeriod = library.entries.filter((entry) => entry.watchedOn && entry.watchedOn >= period.from && entry.watchedOn <= period.to);
  const missing = inPeriod.filter((entry) => !details.has(filmKey(entry)));

  return (
    <div className="pb-(--nav-space)">
    <TopBar />
    <main className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-8 px-5 pt-4 sm:px-8 lg:min-h-[calc(100dvh-5rem-var(--nav-space))] lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div className="min-w-0">
        <h1 className="display text-6xl sm:text-8xl">{periodName}</h1>
        <p className="mt-4 text-lg">
          {t(counted.watches === 1 ? "{n} watch" : "{n} watches", { n: counted.watches })}
          {library.source === "feed" && <span className="text-quiet"> {t("in the public feed, which holds recent films only. Open your export ZIP for everything.")}</span>}
        </p>

        <div role="group" aria-label={t("Period")} className="no-scrollbar -mx-5 mt-8 flex gap-2 overflow-x-auto px-5 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {periods.map((item) => (
            <Chip key={item.label} active={item === period} onClick={() => onPeriod(item.label)}>{item.label}</Chip>
          ))}
        </div>

        <ol className="glass mt-7 max-w-md rounded-3xl p-2">
          {slides.map((item, i) => (
            <li key={item.id}>
              <button
                type="button"
                aria-current={i === index ? "true" : undefined}
                onClick={() => {
                  setPlaying(false);
                  setCurrent(i);
                }}
                className={cn("flex min-h-11 w-full items-center gap-4 rounded-2xl px-3 text-left font-semibold transition-colors", i === index ? "bg-raised" : "text-quiet hover:text-foreground")}
              >
                <span className={cn("w-6 tabular-nums", i === index && "text-tint")}>{String(i + 1).padStart(2, "0")}</span>
                {t(item.name)}
              </button>
            </li>
          ))}
        </ol>

        {missing.length > 0 && (
          <div className="mt-8 max-w-md border-t pt-5">
            {progress ? (
              <div role="status" className="flex items-center justify-between gap-4">
                <span className="tabular-nums">{t("Reading film {done} of {total}", progress)}</span>
                <Button variant="glass" onClick={stop}>{t("Stop")}</Button>
              </div>
            ) : (
              <>
                <p className="text-quiet">{t("Hours, directors and genres need each film looked up once.")}</p>
                <Button variant="glass" className="mt-3" onClick={() => load(missing)}>
                  {t(missing.length === 1 ? "Look up {n} film" : "Look up {n} films", { n: missing.length })}
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="mx-auto w-full max-w-md lg:w-[min(27rem,42vw)]">
        <div className="flex items-center justify-center lg:h-[calc(100dvh-25.5rem)] lg:min-h-80">
          <CardCanvas
            scene={scene}
            label={t("{slide} slide for {period}", { slide: t(slide.name), period: periodName })}
            playing={playing}
            onEnded={next}
            className="max-h-full w-auto max-w-full rounded-3xl shadow-2xl max-lg:w-full"
          />
        </div>
        <div className="mt-5 space-y-3">
          <SegmentedControl block label={t("Slide shape")} value={format} onValueChange={(value) => setFormat(value as FormatId)} options={Object.values(FORMATS).map(({ id, name, use }) => ({ value: id, label: name, ariaLabel: `${t(use)}, ${name}` }))} />
          <label htmlFor={watermarkId} className="flex min-h-11 cursor-pointer items-center justify-between gap-4 px-2">
            <span>{t("Watermark")}</span>
            <Switch id={watermarkId} checked={watermark} disabled={saving || recording !== null} onCheckedChange={onWatermark} />
          </label>
          {recording === null ? (
            <div className="flex gap-2">
              <Button variant="glass" size="icon-lg" aria-label={t(playing ? "Pause" : "Play every slide")} onClick={() => {
                if (!playing) setCurrent(0);
                setPlaying(!playing);
              }}>
                {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
              </Button>
              <Button variant="glass" className="h-13 flex-1" disabled={saving} onClick={saveImages}><ImageDown aria-hidden />{t("Save images")}</Button>
              {canRecord() && <Button className="h-13 flex-1" disabled={saving} onClick={saveVideo}><Film aria-hidden />{t("Save video")}</Button>}
            </div>
          ) : (
            <div role="status" className="flex items-center justify-between glass rounded-full py-1.5 pr-1.5 pl-5">
              <span className="text-sm tabular-nums">{t("Recording {percent}%", { percent: Math.round(recording * 100) })}</span>
              <Button variant="glass" onClick={() => recorder.current?.abort()}>{t("Stop")}</Button>
            </div>
          )}
        </div>
      </div>
    </main>
    <Footer />
    </div>
  );
}
