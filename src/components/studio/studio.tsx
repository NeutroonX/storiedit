"use client";

import { ChevronLeft, Clapperboard, ImageIcon, Layers, LayoutTemplate, Palette, Pause, Play, Redo2, SwatchBook, Type, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { cn } from "cn";
import { MadeBy } from "@/components/app/made-by";
import { Button } from "@/components/ui/button";
import { useCard } from "@/hooks/use-card";
import { useSceneState } from "@/hooks/use-scene";
import { useRoom } from "@/hooks/use-tints";
import type { Edits, Layer } from "@/lib/card/types";
import { withWatermark } from "@/lib/card/style";
import { isComplete } from "@/lib/card/art";
import { editsKey, nameOf, useStudio, type Subject } from "@/lib/store/studio";
import { t } from "@/lib/words";
import { ArtPanel, type Slot } from "./art-panel";
import { CardEditor } from "./card-editor";
import { ColourPanel } from "./colour-panel";
import { ExportMenu } from "./export-menu";
import { FilmPicker } from "./film-picker";
import { LayerPanel } from "./layer-panel";
import { LayersPanel } from "./layers-panel";
import { LayoutPanel } from "./layout-panel";
import { LookPanel } from "./look-panel";
import { TextPanel } from "./text-panel";

const TOOLS = [
  { id: "layout", label: "Styles", icon: LayoutTemplate },
  { id: "art", label: "Artwork", icon: ImageIcon },
  { id: "look", label: "Look", icon: SwatchBook },
  { id: "text", label: "Text", icon: Type },
  { id: "colour", label: "Colour", icon: Palette },
  { id: "layers", label: "Layers", icon: Layers },
] as const;
type ToolId = (typeof TOOLS)[number]["id"];

const NO_EDITS: Edits = {};
/** Longest side of the pictures behind the preview. Saving asks for more. */
const PREVIEW = 1440;

export function Studio() {
  const ready = useStudio((state) => state.ready);
  const subject = useStudio((state) => state.subject);
  const opened = useStudio((state) => state.opened);
  /** The card another film is being chosen for. Next.js keeps this page alive when it is left, so a new card must end that. */
  const [choosing, setChoosing] = useState<number | null>(null);

  if (!ready) return <main aria-busy className="min-h-dvh" />;
  if (!subject || choosing === opened) return <FilmPicker onDone={() => setChoosing(null)} canCancel={subject !== null} />;
  return <Workbench key={opened} subject={subject} onChange={() => setChoosing(opened)} />;
}

function Workbench({ subject, onChange }: { subject: Subject; onChange: () => void }) {
  const router = useRouter();
  const { design, past, future, undo, redo } = useStudio();
  const [tool, setTool] = useState<ToolId>("layout");
  /** On a phone the panel folds away to give the card the screen. */
  const [open, setOpen] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot>({ kind: "poster" });
  const [playing, setPlaying] = useState(false);
  const card = useCard(subject, design);
  const { compose } = card;
  useRoom(card.tint, card.poster);

  const { template, format } = design;
  const { scene: base, loading, retry } = useSceneState(useCallback(() => compose(template, format, PREVIEW), [compose, template, format]));
  const own = design.edits[editsKey(design)] ?? NO_EDITS;
  const edits = useMemo(() => withWatermark(own, design.watermark), [own, design.watermark]);
  const scene = useMemo(() => base && { ...base, edits }, [base, edits]);
  const layers = scene?.layers ?? [];
  const arriving = loading ? "loading" : scene && !isComplete(scene.layers, scene.art) ? "missing" : null;
  const layer = layers.find((item) => item.id === selected) ?? null;
  const background = layers.find((item) => item.id === "art");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z") return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea")) return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const slotOf = (picture: Layer): Slot | null => {
    if (picture.type !== "art" || picture.whole) return null;
    if (picture.src === design.ground) return { kind: "still" };
    if (subject.kind === "film") return { kind: picture.src === card.still && picture.src !== card.poster ? "still" : "poster" };
    const film = card.films.find((item) => item.poster === picture.src);
    return film ? { kind: "film", id: film.id } : null;
  };
  const pictureSlot = layer && slotOf(layer);
  const select = (id: string | null) => {
    setSelected(id);
    if (id) setOpen(true);
  };
  const name = nameOf(subject, design);
  // Looks apply to the background, so that is the picture they are shown on.
  const sample = background?.type === "art" ? background.src : card.poster;

  return (
    <main className="flex h-dvh flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_27rem] lg:grid-rows-[auto_minmax(0,1fr)]">
      <header className="flex items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 lg:col-span-2 lg:px-6">
        <Button variant="glass" size="icon" aria-label={t("Back")} onClick={() => (history.length > 1 ? router.back() : router.push("/"))}><ChevronLeft aria-hidden /></Button>
        <button type="button" onClick={onChange} aria-label={t("Change film")} className="glass flex h-11 min-w-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors hover:bg-white/10">
          <Clapperboard aria-hidden className="size-4.5 shrink-0" />
          <span className="truncate max-sm:sr-only">{name}</span>
        </button>
        <h1 className="sr-only">{name}</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="glass" size="icon" aria-label={t("Undo")} disabled={!past.length} onClick={undo}><Undo2 aria-hidden /></Button>
          <Button variant="glass" size="icon" aria-label={t("Redo")} disabled={!future.length} onClick={redo}><Redo2 aria-hidden /></Button>
          <Button variant="glass" size="icon" disabled={!scene} aria-label={t(playing ? "Stop preview" : "Play as video")} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
          </Button>
          <ExportMenu name={name} subject={subject} card={card} edits={edits} disabled={!scene} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col px-5 pt-1 pb-4 lg:px-10 lg:pb-8">
        <CardEditor scene={scene} label={t("Card for {title}", { title: name })} arriving={arriving} onRetry={retry} selected={layer} onSelect={select} playing={playing} onEnded={() => setPlaying(false)} />
      </div>

      <aside className="glass-bar flex min-h-0 flex-col max-lg:rounded-t-4xl lg:mr-6 lg:mb-6 lg:rounded-4xl">
        {/* A new panel starts at its top, wherever the last one was left. */}
        <div key={layer ? "layer" : tool} className={cn("no-scrollbar min-h-0 overflow-y-auto overscroll-contain px-5 pt-5 pb-5 max-lg:h-[min(40dvh,24rem)] lg:order-2 lg:flex-1", !open && "max-lg:hidden")}>
          {layer ? (
            <LayerPanel
              key={layer.id}
              layer={layer}
              edits={edits}
              tints={card.tints}
              onClose={() => setSelected(null)}
              onChangePicture={pictureSlot && (() => {
                setSlot(pictureSlot);
                setTool("art");
                setSelected(null);
              })}
            />
          ) : (
            <>
              {tool === "layout" && <LayoutPanel subject={subject} compose={compose} />}
              {tool === "art" && <ArtPanel subject={subject} card={card} slot={slot} onSlot={setSlot} background={background} edits={edits} />}
              {tool === "look" && <LookPanel src={sample} tints={card.tints} />}
              {tool === "text" && <TextPanel subject={subject} details={card.details} />}
              {tool === "colour" && <ColourPanel tints={card.tints} />}
              {tool === "layers" && <LayersPanel layers={layers} edits={edits} onSelect={select} />}
            </>
          )}
          <MadeBy className="mt-8 text-center text-sm text-quiet" />
        </div>
        <div role="group" aria-label={t("Studio tools")} className="flex shrink-0 justify-between gap-1 border-t px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:order-1 lg:border-t-0 lg:border-b lg:px-3 lg:py-2.5">
          {TOOLS.map(({ id, label, icon: Icon }) => {
            const active = tool === id && !layer;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelected(null);
                  setTool(id);
                  setOpen(!(active && open));
                }}
                className={cn("flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold transition-colors", active ? "chosen" : "text-quiet hover:text-foreground")}
              >
                <Icon aria-hidden className="size-5.5" />
                {t(label)}
              </button>
            );
          })}
        </div>
      </aside>
    </main>
  );
}
