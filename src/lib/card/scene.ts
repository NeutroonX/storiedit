import { t } from "@/lib/words";
import { prepareArt } from "./art";
import { buildPalette, readable } from "./color";
import { FORMATS, safeArea } from "./format";
import type { Scene } from "./paint";
import { WATERMARK, withWatermark, type Style } from "./style";
import { backdrop } from "./templates/parts";
import { headline, line } from "./text";
import { loadFaces, typesetter } from "./typesetter";
import type { CardFrame, Edits, Extra, FormatId, Layer, Logo, ShapeLayer, Stage, TextLayer } from "./types";
import { faceOf, type VoiceId } from "./voices";

export interface StageOptions extends Style {
  format: FormatId;
  logo: Logo | null;
  handle: string | null;
}

/** Longest side of a finished export; previews ask for less. */
export const FULL_DETAIL = 1920;

/** Words or a stamp the person added, set in the middle until it is moved. */
function extraLayer(stage: Stage, { id, kind }: Extra): Layer {
  const stamp = kind === "stamp";
  const w = stage.w * (stamp ? 0.5 : 0.7);
  const layer = headline(stage, t(stamp ? "Seen it" : "Your words"), { x: (stage.w - w) / 2, y: stage.h * 0.45, w, h: stage.h * 0.2 }, {
    id, label: stamp ? "Stamp" : "Text", align: "center", maxLines: 4, maxSize: stamp ? 84 : 110, color: stamp ? stage.palette.tint : undefined,
  });
  if (!stamp) return layer;
  // The border should hug the words, not the area they were fitted to.
  return { ...hugged(layer), stamped: true, rotate: -9 };
}

/** Narrows a layer to its words. */
function hugged(layer: TextLayer): TextLayer {
  const left = Math.min(...layer.lines.map((line) => line.x));
  return { ...layer, box: { ...layer.box, x: layer.box.x + left, w: layer.box.w - left * 2 }, lines: layer.lines.map((line) => ({ ...line, x: line.x - left })) };
}

/** Frames from this width on have room for the watermark. */
const ROOMY_FRAME = 36;

/** One quiet line in the margin at the foot of the card, clear of the layout. It sits on the frame when there is one. */
export function watermark(stage: Stage, frame: CardFrame | null, paper?: string): TextLayer {
  const size = 22;
  const border = frame?.width ?? 0;
  const onFrame = frame !== null && border >= ROOMY_FRAME;
  const middle = stage.h - (onFrame ? border / 2 : Math.max(34, border + 20));
  const words = line(stage, "Made with Storied IT", { x: stage.safe.x, y: middle - size * 0.65, w: stage.safe.w }, {
    id: WATERMARK, label: "Watermark", size, align: "center", color: onFrame ? readable(frame.color) : paper ? readable(paper) : stage.palette.ink,
  });
  return { ...hugged(words), alpha: 0.6, shadow: !onFrame && !paper, overFrame: true };
}

/** Puts a drawn background where the layout has its own, or beneath everything where it has none. */
function grounded(layers: Layer[], stage: Stage, ground: string | null): Layer[] {
  if (!ground) return layers;
  if (!layers.some((layer) => layer.id === "art")) {
    const under = backdrop(ground, { x: 0, y: 0, w: stage.w, h: stage.h }, "plain");
    return under ? [under, ...layers] : layers;
  }
  return layers.map((layer) => {
    if (layer.type !== "art") return layer;
    if (layer.id === "art") return { ...layer, src: ground, treatment: "plain", dim: Math.min(layer.dim ?? 0, 0.2), crop: { x: 0.5, y: 0.5, zoom: 1 } };
    // A pane of glass shows what is behind it.
    return layer.scene ? { ...layer, src: ground } : layer;
  });
}

export async function composeScene(
  options: StageOptions,
  build: (stage: Stage) => (Layer | null)[],
  { edits = {}, detail = FULL_DETAIL, voices = [], seconds }: { edits?: Edits; detail?: number; voices?: VoiceId[]; seconds?: number } = {},
): Promise<Scene> {
  const { format, voice, words, treatment } = options;
  // Some layouts bring a face of their own, so those two are always at hand once a card is drawn.
  await loadFaces(new Set<VoiceId>([voice, "typed", "script", ...voices, ...Object.values(words).flatMap((word) => word.voice ?? [])]));
  const { w, h } = FORMATS[format];
  const system = faceOf("system").family;
  const stage: Stage = {
    w,
    h,
    format,
    safe: safeArea(format),
    palette: buildPalette(options.tint),
    head: faceOf(voice),
    body: { family: system, weight: 500 },
    strong: { family: system, weight: 700 },
    faceOf,
    type: typesetter(),
    show: options.show,
    rating: options.rating,
    logo: options.logo,
    words,
    drawn: options.ground !== null,
    handle: options.handle,
  };
  const built = [...build(stage), ...options.extras.map((extra) => extraLayer(stage, extra))].filter((layer) => layer !== null);
  // A page that runs to the edges needs a dark watermark.
  const paper = built.find((layer): layer is ShapeLayer => layer.type === "shape" && layer.id === "page");
  // A layout can bring a mark of its own, as Wrapped does.
  if (!built.some((layer) => layer.id === WATERMARK)) built.push(watermark(stage, options.frame, paper?.color));
  const layers = grounded(built, stage, options.ground)
    .map((layer) => (treatment && layer.id === "art" && layer.type === "art" ? { ...layer, treatment } : layer));
  return { stage, layers, edits: withWatermark(edits, options.watermark), frame: options.frame, art: await prepareArt(layers, stage, options.grade, detail), seconds };
}
