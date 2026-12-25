"use client";

import { Film, Images, Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { canRecord, download, renderMp4, renderPng, zipped } from "@/lib/card/export";
import { trailer, wrappedScene, type Show, type WrappedSlide } from "@/lib/card/templates/wrapped";
import { report, track } from "@/lib/telemetry/track";
import { explain, t } from "@/lib/words";
import { fileName, setName } from "./file-name";
import { canHandOver, ShareSheet } from "./share-sheet";

type What = "video" | "pictures";
const NOTED: Record<What, string> = { video: "Saved a Wrapped video", pictures: "Saved Wrapped pictures" };

/** The whole of Wrapped to keep: a film short enough for one story, or every slide as a picture. */
export function Keep({ show, slides }: { show: Show; slides: WrappedSlide[] }) {
  const [work, setWork] = useState<{ what: What; done: number } | null>(null);
  const [made, setMade] = useState<{ of: Show; what: What; files: File[] } | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shares] = useState(canHandOver);
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);

  const make = async (what: What, { signal }: AbortController): Promise<File[]> => {
    const onProgress = (done: number) => setWork({ what, done });
    if (what === "video") {
      const scenes = trailer(show, slides).map((slide) => ({ seconds: slide.seconds, compose: () => wrappedScene(show, slide) }));
      return [new File([await renderMp4(scenes, onProgress, signal)], `${setName(show)}.mp4`, { type: "video/mp4" })];
    }
    const files: File[] = [];
    // One at a time, so that no more than one full-size canvas is held.
    for (const [i, slide] of slides.entries()) {
      signal.throwIfAborted();
      files.push(new File([await renderPng(await wrappedScene(show, slide))], fileName(show, i, slide), { type: "image/png" }));
      onProgress((i + 1) / slides.length);
    }
    return files;
  };

  const keep = async (what: What) => {
    // The second tap on a running job ends it.
    if (work) return job.current?.abort();
    const controller = (job.current = new AbortController());
    try {
      let files = made?.of === show && made.what === what ? made.files : null;
      if (!files) {
        setWork({ what, done: 0 });
        files = await make(what, controller);
        setMade({ of: show, what, files });
        track("action", NOTED[what]);
      }
      // Work this long outlasts the tap that began it, and a phone opens its share menu only straight after one.
      if (shares) return setSharing(true);
      const file = files.length > 1 ? await zipped(files, `${setName(show)}.zip`) : files[0];
      download(file, file.name);
      toast.success(t(what === "video" ? "Video saved" : "{n} pictures saved", { n: slides.length }));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      report(error, NOTED[what]);
      toast.error(explain(error));
    } finally {
      setWork(null);
    }
  };

  const button = (what: What, icon: ReactNode, label: string) => {
    const busy = work?.what === what;
    return (
      <Button variant="glass" size="lg" className="px-3! tabular-nums" disabled={work !== null && !busy} onClick={() => keep(what)}>
        {busy ? <Loader2 aria-hidden className="animate-spin" /> : icon}
        {busy ? t("Stop, {n}%", { n: Math.round(work.done * 100) }) : t(label)}
      </Button>
    );
  };

  return (
    <>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {canRecord() && button("video", <Film aria-hidden />, "Save video")}
        {button("pictures", <Images aria-hidden />, "Save pictures")}
      </div>
      <ShareSheet open={sharing} onOpenChange={setSharing} title={t(made?.what === "video" ? "Your video is ready" : "Your pictures are ready")} files={made?.files ?? null} archive={`${setName(show)}.zip`} />
    </>
  );
}
