import type { Locale } from "@/lib/i18n";
import { prepareArt } from "./art";
import { buildPalette } from "./color";
import { FORMATS, safeArea } from "./format";
import type { Scene } from "./paint";
import type { Style } from "./style";
import { backdrop, say } from "./templates/parts";
import { headline } from "./text";
import { loadFaces, typesetter } from "./typesetter";
import type { Edits, Extra, FormatId, Layer, Logo, Stage } from "./types";
import { faceOf, type VoiceId } from "./voices";

export interface StageOptions extends Style {
  format: FormatId;
  logo: Logo | null;
  handle: string | null;
  locale: Locale;
}

/** Longest side of a finished export; previews ask for less. */
export const FULL_DETAIL = 1920;

/** Words or a stamp the person added, set in the middle until it is moved. */
function extraLayer(stage: Stage, { id, kind }: Extra): Layer {
  const stamp = kind === "stamp";
  const w = stage.w * (stamp ? 0.5 : 0.7);
  const layer = headline(stage, say(stage, stamp ? "Seen it" : "Your words"), { x: (stage.w - w) / 2, y: stage.h * 0.45, w, h: stage.h * 0.2 }, {
    id, label: stamp ? "Stamp" : "Text", align: "center", maxLines: 4, maxSize: stamp ? 84 : 110, color: stamp ? stage.palette.tint : undefined,
  });
  if (!stamp) return layer;
  // The border should hug the words, not the area they were fitted to.
  const left = Math.min(...layer.lines.map((line) => line.x));
  return { ...layer, stamped: true, rotate: -9, box: { ...layer.box, x: layer.box.x + left, w: layer.box.w - left * 2 }, lines: layer.lines.map((line) => ({ ...line, x: line.x - left })) };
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
  { edits = {}, detail = FULL_DETAIL }: { edits?: Edits; detail?: number } = {},
): Promise<Scene> {
  const { format, voice, words, treatment } = options;
  // Some layouts bring a face of their own, so those two are always at hand once a card is drawn.
  await loadFaces(new Set<VoiceId>([voice, "typed", "script", ...Object.values(words).flatMap((word) => word.voice ?? [])]));
  const { w, h } = FORMATS[format];
  const system = faceOf("system").family;
  const stage: Stage = {
    w,
    h,
    format,
    locale: options.locale,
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
  const layers = grounded([...build(stage), ...options.extras.map((extra) => extraLayer(stage, extra))].filter((layer) => layer !== null), stage, options.ground)
    .map((layer) => (treatment && layer.id === "art" && layer.type === "art" ? { ...layer, treatment } : layer));
  return { stage, layers, edits, frame: options.frame, art: await prepareArt(layers, stage, options.grade, detail) };
}
