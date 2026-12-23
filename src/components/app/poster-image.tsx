"use client";

import { useEffect, useState } from "react";
import { cn } from "cn";
import { readMade } from "@/lib/card/made/name";
import { addressOf, isLocal, proxied } from "@/lib/card/source";

interface Props {
  src: string | null | undefined;
  /** Shown where there is no picture. Pictures themselves are named by the text beside them. */
  title: string;
  /** Longest side it will be shown at, in real pixels. */
  detail?: number;
  /** For the one picture a page opens with. */
  eager?: boolean;
  className?: string;
}

/** Pauses before a picture is asked for again, in milliseconds. */
const RETRIES = [600, 2500];

export function PosterImage({ src, title, detail = 480, eager, className }: Props) {
  const [failed, setFailed] = useState<{ src: string; times: number; waiting: boolean } | null>(null);
  const times = failed && failed.src === src ? failed.times : 0;
  const address = useAddress(src, detail, times);
  const frame = cn("aspect-2/3 w-full rounded-2xl bg-surface object-cover", className);
  if (!src || times > RETRIES.length) return <span className={cn(frame, "flex items-end p-3 text-left text-sm leading-snug text-quiet")}>{title}</span>;
  if (!address || (times > 0 && failed?.waiting)) return <span aria-hidden className={cn(frame, "block")} />;
  const onError = () => {
    const next = { src, times: times + 1, waiting: true };
    setFailed(next);
    // Unless another picture has been asked for since.
    setTimeout(() => setFailed((now) => (now === next ? { ...next, waiting: false } : now)), RETRIES[times]);
  };
  // A new element for a new picture: a reused one would show the last picture until this one arrives.
  // eslint-disable-next-line @next/next/no-img-element -- already resized and cached by the image route
  return <img key={`${pictureOf(src)} ${times}`} src={address} alt="" loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" onError={onError} className={frame} />;
}

/** The same for one drawing in every colour, so that it stays up while it is redrawn. */
function pictureOf(src: string): string {
  const made = readMade(src);
  return made ? `${made.style} ${made.title}` : src;
}

function useAddress(src: string | null | undefined, detail: number, times: number): string | null {
  const [local, setLocal] = useState<{ src: string; url: string } | null>(null);
  const own = src && isLocal(src) ? src : null;
  useEffect(() => {
    if (!own) return;
    let current = true;
    addressOf(own, detail).then((url) => current && setLocal({ src: own, url }), () => undefined);
    return () => {
      current = false;
    };
  }, [own, detail, times]);
  if (own) return local && pictureOf(local.src) === pictureOf(own) ? local.url : null;
  return src ? proxied(src, detail) : null;
}
