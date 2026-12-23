"use client";

import { useEffect, useState } from "react";
import { cn } from "cn";
import { isMade } from "@/lib/card/made/name";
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

export function PosterImage({ src, title, detail = 480, eager, className }: Props) {
  const address = useAddress(src, detail);
  const frame = cn("aspect-2/3 w-full rounded-2xl bg-surface object-cover", className);
  if (!src) return <span className={cn(frame, "flex items-end p-3 text-left text-sm leading-snug text-quiet")}>{title}</span>;
  if (!address) return <span aria-hidden className={cn(frame, "block")} />;
  // eslint-disable-next-line @next/next/no-img-element -- already resized and cached by the image route
  return <img src={address} alt="" loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" className={frame} />;
}

function useAddress(src: string | null | undefined, detail: number): string | null {
  const [local, setLocal] = useState<{ src: string; url: string } | null>(null);
  const own = src && isLocal(src) ? src : null;
  useEffect(() => {
    if (!own) return;
    let current = true;
    addressOf(own, detail).then((url) => current && setLocal({ src: own, url }), () => undefined);
    return () => {
      current = false;
    };
  }, [own, detail]);
  // While a drawing is redone in another colour, the last one stays up.
  if (own) return local && (local.src === own || isMade(own)) ? local.url : null;
  return src ? proxied(src, detail) : null;
}
