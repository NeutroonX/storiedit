"use client";

import { ChevronLeft, ChevronRight, LayoutGrid, Pause, Play, Share, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { cn } from "cn";
import { MODAL_ROOT, useModal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { renderPng } from "@/lib/card/export";
import { wrappedScene, type Show, type WrappedSlide } from "@/lib/card/templates/wrapped";
import { report } from "@/lib/telemetry/track";
import { explain, t } from "@/lib/words";
import { fileName } from "./file-name";
import { LineNumber } from "./line-number";
import { ShareSheet } from "./share-sheet";
import { SlideFilm } from "./slide-film";

/** Milliseconds after which a touch holds the slide instead of turning it. */
const HOLD = 220;
/** Pixels a finger moves before it drags the card, and how far down lets it go. */
const [LOOSE, FAR] = [10, 110];
/** Slides kept ready before and after the one in front. */
const [BEHIND, AHEAD] = [1, 2];

interface Props {
  show: Show;
  slides: WrappedSlide[];
  index: number;
  onIndex: (index: number) => void;
  open: boolean;
  onClose: () => void;
}

interface Press {
  x: number;
  y: number;
  timer: ReturnType<typeof setTimeout>;
  /** Held or dragged, so that letting go does not turn the slide. */
  spent: boolean;
}

/** Shows the year full screen, one slide after another. Touch the sides to turn, hold to stop, pull down to leave. */
export function Player({ show, slides, index, onIndex, open, onClose }: Props) {
  const { dialog, mounted, shown } = useModal(open, onClose, 220);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [picture, setPicture] = useState<{ of: WrappedSlide; files: File[] } | null>(null);
  const [wrong, setWrong] = useState<{ of: WrappedSlide; text: string } | null>(null);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const card = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const slide = slides[index];

  const turn = useCallback((by: number) => {
    if (index + by >= slides.length) onClose();
    else onIndex(Math.max(0, index + by));
  }, [index, slides.length, onIndex, onClose]);
  const onEnded = useCallback(() => turn(1), [turn]);
  const onPlayed = useCallback((share: number) => {
    const bar = bars.current[index];
    if (bar) bar.style.scale = `${share} 1`;
  }, [index]);
  useEffect(() => {
    bars.current.forEach((bar, i) => bar && (bar.style.scale = i < index ? "1 1" : "0 1"));
  }, [index, mounted]);

  const share = async () => {
    setSharing(true);
    setWrong(null);
    if (picture?.of === slide) return;
    try {
      const drawn = await renderPng(await wrappedScene(show, slide));
      setPicture({ of: slide, files: [new File([drawn], fileName(show, index, slide), { type: "image/png" })] });
    } catch (error) {
      report(error, "Drawing a Wrapped slide");
      setWrong({ of: slide, text: explain(error) });
      setSharing(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") turn(1);
    else if (event.key === "ArrowLeft") turn(-1);
    else if (event.key === " " && !(event.target instanceof HTMLButtonElement)) setPaused((now) => !now);
    else return;
    event.preventDefault();
  };

  const onPointerDown = ({ clientX: x, clientY: y, button }: PointerEvent) => {
    if (button) return;
    const timer = setTimeout(() => {
      if (press.current) press.current.spent = true;
      setHeld(true);
    }, HOLD);
    press.current = { x, y, timer, spent: false };
  };
  const onPointerMove = ({ clientX, clientY }: PointerEvent) => {
    const { current } = press;
    if (!current || !card.current) return;
    const down = clientY - current.y;
    if (Math.max(Math.abs(down), Math.abs(clientX - current.x)) > LOOSE) current.spent = true;
    if (current.spent && down > 0) card.current.style.translate = `0 ${down}px`;
  };
  const onPointerEnd = ({ clientY, type }: PointerEvent) => {
    const { current } = press;
    if (!current) return;
    clearTimeout(current.timer);
    setHeld(false);
    if (card.current) card.current.style.translate = "";
    if (type === "pointerup" && current.spent && clientY - current.y > FAR) onClose();
  };
  /** The click that ends a hold or a drag is not a tap. */
  const onClickCapture = (event: MouseEvent) => {
    if (press.current?.spent) event.stopPropagation();
    press.current = null;
  };

  if (!mounted || !slide) return null;
  const playing = shown && !paused && !held && !sharing;

  return (
    <>
      <dialog ref={dialog} aria-label={t("Wrapped {year}", { year: show.w.year })} onKeyDown={onKeyDown} className={cn(MODAL_ROOT, "bg-black transition-opacity duration-200", !shown && "opacity-0")}>
        <div data-modal-panel tabIndex={-1} className="flex h-full flex-col gap-3 pt-[env(safe-area-inset-top)] pb-[max(0.75rem,env(safe-area-inset-bottom))] outline-none lg:gap-5 lg:pt-7 lg:pb-7">
          <div className="relative min-h-0 flex-1 [container-type:size]">
            <div ref={card} className="absolute inset-0 m-auto h-[min(100cqh,177.78cqw)] w-[min(100cqw,56.25cqh)] transition-[translate] duration-200 ease-ios">
              {slides.map((one, i) => {
                const by = i - index;
                if (by < -BEHIND - 1 || by > AHEAD) return null;
                return (
                  <div
                    key={one.id}
                    className={cn(
                      "absolute inset-0 overflow-hidden rounded-3xl bg-surface after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-white/12 after:ring-inset max-lg:after:hidden lg:transition-[translate,scale,opacity] lg:duration-500 lg:ease-ios motion-reduce:transition-none",
                      by !== 0 && "max-lg:invisible",
                      by < 0 && "opacity-35",
                      (by < -1 || by > 1) && "opacity-0",
                    )}
                    style={{ translate: `calc(${by} * (100% + 1.5rem)) 0`, scale: by ? 0.84 : 1 }}
                  >
                    <SlideFilm show={show} slide={one} front={by === 0} playing={playing} onPlayed={onPlayed} onEnded={onEnded} />
                    {/* What comes next stays a surprise. */}
                    <span aria-hidden className={cn("absolute inset-0 grid place-items-center bg-[#0c0c0d] text-quiet transition-opacity duration-300 max-lg:hidden", by <= 0 && "opacity-0")}>
                      <LineNumber n={i + 1} size={84} />
                    </span>
                  </div>
                );
              })}

              <div
                className="absolute inset-0 z-10 flex touch-none select-none [-webkit-touch-callout:none]"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                onClickCapture={onClickCapture}
                onContextMenu={(event) => event.preventDefault()}
              >
                <button type="button" aria-label={t("Previous slide")} onClick={() => turn(-1)} className="w-1/3 cursor-pointer rounded-l-3xl focus-visible:outline-offset-[-3px]" />
                <button type="button" aria-label={t("Next slide")} onClick={() => turn(1)} className="flex-1 cursor-pointer rounded-r-3xl focus-visible:outline-offset-[-3px]" />
              </div>

              <div className={cn("pointer-events-none absolute inset-x-3.5 top-3 z-20 transition-opacity duration-200", held && "opacity-0")}>
                <div aria-hidden className="flex gap-[3px]">
                  {slides.map(({ id }, i) => (
                    <span key={id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/28">
                      <span ref={(bar) => void (bars.current[i] = bar)} className="block size-full origin-left rounded-full bg-white" style={{ scale: "0 1" }} />
                    </span>
                  ))}
                </div>
                <div className="flex h-10 items-center text-white">
                  <span className="text-[13px] font-semibold tabular-nums">{index + 1} / {slides.length}</span>
                  <button type="button" aria-label={t(paused ? "Play" : "Pause")} onClick={() => setPaused(!paused)} className="pointer-events-auto ml-auto grid size-10 cursor-pointer place-items-center rounded-full">
                    {paused ? <Play aria-hidden className="size-4.5 fill-current" /> : <Pause aria-hidden className="size-4.5 fill-current" />}
                  </button>
                  <button type="button" aria-label={t("Close")} onClick={onClose} className="pointer-events-auto -mr-2.5 grid size-10 cursor-pointer place-items-center rounded-full">
                    <X aria-hidden className="size-5.5" />
                  </button>
                </div>
              </div>

              <Button variant="glass" size="icon-lg" aria-label={t("Previous slide")} disabled={index === 0} onClick={() => turn(-1)} className="absolute top-1/2 -left-7 z-20 -translate-x-full -translate-y-1/2 bg-black/60 max-lg:hidden">
                <ChevronLeft aria-hidden />
              </Button>
              <Button variant="glass" size="icon-lg" aria-label={t("Next slide")} onClick={() => turn(1)} className="absolute top-1/2 -right-7 z-20 translate-x-full -translate-y-1/2 bg-black/60 max-lg:hidden">
                <ChevronRight aria-hidden />
              </Button>
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-sm shrink-0 gap-2 px-4">
            <Button variant="light" size="lg" className="min-w-0 flex-1" onClick={share}><Share aria-hidden />{t("Share")}</Button>
            <Button variant="glass" size="icon-lg" aria-label={t("All slides")} onClick={onClose}>
              <LayoutGrid aria-hidden />
            </Button>
          </div>
          {wrong?.of === slide && <p role="alert" className="text-center text-sm text-destructive">{wrong.text}</p>}
          <p aria-live="polite" className="sr-only">{slide.says}</p>
        </div>
      </dialog>
      <ShareSheet open={sharing} onOpenChange={setSharing} title={t("Share this slide")} files={picture?.of === slide ? picture.files : null} />
    </>
  );
}
