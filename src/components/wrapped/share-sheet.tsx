"use client";

import { Check, Copy, Download, Loader2, Share } from "lucide-react";
import { useState } from "react";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { download, zipped } from "@/lib/card/export";
import { report, track } from "@/lib/telemetry/track";
import { explain, t } from "@/lib/words";

/** Instagram's mark, from Simple Icons (CC0). */
const INSTAGRAM = "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077";

/** Whether this device can hand files to another app. */
export const canHandOver = () => navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] }) ?? false;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Null while they are being drawn. They have to be there before the tap, or the phone refuses to open its share menu. */
  files: File[] | null;
  /** What several files together are saved as. */
  archive?: string;
}

/**
 * The ways out of the site for a slide, a video or a whole set. No website may post to a story by itself: the phone's own
 * share menu carries the files into Instagram and the rest, so every app goes through it.
 */
export function ShareSheet({ open, onOpenChange, title, files, archive = "wrapped.zip" }: Props) {
  const [said, setSaid] = useState<{ of: File[]; done?: "copied" | "saved"; wrong?: string } | null>(null);
  const [shares] = useState(canHandOver);
  const [copies] = useState(() => typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write));
  const note = said && said.of === files ? said : null;
  const many = (files?.length ?? 1) > 1;
  const video = files?.[0].type === "video/mp4";
  const picture = !many && !video;
  const what = many ? "Wrapped pictures" : video ? "a Wrapped video" : "a Wrapped slide";

  const attempt = (action: string, act: (files: File[]) => Promise<"copied" | "saved" | void>) => async () => {
    if (!files) return;
    try {
      const done = await act(files);
      track("action", action);
      setSaid({ of: files, done: done || undefined });
    } catch (error) {
      // Leaving the share menu without choosing is not a fault.
      if (error instanceof DOMException && error.name === "AbortError") return;
      report(error, action);
      setSaid({ of: files, wrong: explain(error) });
    }
  };
  const share = (action: string) => attempt(action, (all) => navigator.share({ files: all }));
  const save = attempt(`Saved ${what}`, async (all) => {
    const file = many ? await zipped(all, archive) : all[0];
    download(file, file.name);
    return "saved";
  });
  const copy = attempt(`Copied ${what}`, async ([file]) => {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
    return "copied";
  });

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      side="bottom"
      title={title}
      description={t(
        !shares ? "Save it or copy it here, then add it to your story from your phone."
          : many ? "The menu that opens can put them in your photos or send them to an app."
            : "Choose Instagram in the menu that opens, then Story.",
      )}
      className="mx-auto lg:max-w-md!"
    >
      <div className="grid grid-cols-2 gap-2 pt-1 pb-2">
        {shares && !many && (
          <Button variant="light" size="lg" className="col-span-2" disabled={!files} onClick={share(`Shared ${what} to Instagram`)}>
            {files ? <svg aria-hidden viewBox="0 0 24 24" className="fill-current"><path d={INSTAGRAM} /></svg> : <Loader2 aria-hidden className="animate-spin" />}
            {t("Instagram Story")}
          </Button>
        )}
        {shares && (
          <Button variant={many ? "light" : "glass"} size="lg" className="col-span-2" disabled={!files} onClick={share(`Shared ${what}`)}>
            <Share aria-hidden />{t(many ? "Photos and other apps" : "WhatsApp, X and other apps")}
          </Button>
        )}
        <Button variant={shares ? "glass" : "light"} size="lg" className={picture && copies ? "px-3!" : "col-span-2"} disabled={!files} onClick={save}>
          {note?.done === "saved" ? <Check aria-hidden /> : <Download aria-hidden />}
          {t(note?.done === "saved" ? "Saved" : many ? "Save as a ZIP" : video ? "Save video" : "Save picture")}
        </Button>
        {picture && copies && (
          <Button variant="glass" size="lg" className="px-3!" disabled={!files} onClick={copy}>
            {note?.done === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}{t(note?.done === "copied" ? "Copied" : "Copy picture")}
          </Button>
        )}
      </div>
      {note?.wrong && <p role="alert" className="text-center text-sm text-destructive">{note.wrong}</p>}
    </Sheet>
  );
}
