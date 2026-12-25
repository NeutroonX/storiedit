import { develop, findTints } from "@/lib/engine/client";
import { NEUTRAL, type Grade } from "@/lib/engine/grade";
import { NEUTRAL_TINT } from "./color";
import { isMade } from "./made/name";
import { addressOf, sizeFor } from "./source";
import type { ArtLayer, Layer, Logo, Palette, Stage } from "./types";
import { stripKey } from "./walk";

/** Developed pictures by layer id. */
export type ArtMap = ReadonlyMap<string, ImageBitmap>;

/** Every picture a layer needs, as a layer of its own. */
const picturesOf = (layer: Layer): ArtLayer[] =>
  layer.type === "art" ? [layer]
  : layer.type === "walk" && layer.strip ? layer.strip.pictures.map((src, i): ArtLayer => ({ type: "art", id: stripKey(layer, i), label: layer.label, box: { x: 0, y: 0, w: 0, h: layer.strip!.h }, src, treatment: "plain", crop: { x: 0.5, y: 0.5, zoom: 1 } }))
  : [];

/** Blur of a soft background before any is added by hand. */
const SOFT = 0.5;

/** Whether every picture of a card arrived. */
export const isComplete = (layers: Layer[], art: ArtMap) => layers.flatMap(picturesOf).every(({ id }) => art.has(id));

/** What the layout asks of a picture, then what the person asked on top. */
function gradeFor(layer: ArtLayer, palette: Palette, own: Grade): Grade {
  const wanted = layer.id === "art" ? own : NEUTRAL;
  if (layer.treatment === "tinted" && wanted.duotone === 0) return { ...wanted, duotone: 1, shadow: palette.shade, light: palette.tint };
  if (layer.treatment === "soft") return { ...wanted, blur: SOFT + wanted.blur * (1 - SOFT), grain: wanted.grain * 0.6 };
  return wanted;
}

/**
 * Loads and develops every picture a card needs. `detail` is the card's own
 * longest side in real pixels, so thumbnails stay cheap. Pictures that fail are left out.
 */
export async function prepareArt(layers: Layer[], stage: Stage, grade: Grade, detail: number): Promise<ArtMap> {
  const loaded = await Promise.all(
    layers.flatMap(picturesOf).map(async (layer): Promise<[string, ImageBitmap] | null> => {
      const share = (Math.max(layer.box.w, layer.box.h) / Math.max(stage.w, stage.h)) * layer.crop.zoom;
      const longest = layer.treatment === "soft" ? 240 : sizeFor(detail * share);
      try {
        const own = gradeFor(layer, stage.palette, grade);
        const load = async () => develop(await addressOf(layer.src, longest, { urgent: true }), longest, own);
        // The address of a drawing can be let go while it is on its way here. Asking again draws it again.
        return [layer.id, await load().catch((error) => (isMade(layer.src) ? load() : Promise.reject(error)))];
      } catch {
        return null;
      }
    }),
  );
  return new Map(loaded.filter((item) => item !== null));
}

/** Shape of a title's lettering, which decides how much room it takes on the card. */
export async function measureLogo(src: string): Promise<Logo> {
  const { width, height } = await develop(await addressOf(src, 960), 960, NEUTRAL);
  return { src, w: width, h: height };
}

/** Colours found in a picture, strongest first. */
export async function readTints(src: string): Promise<string[]> {
  const found = await findTints(await addressOf(src, 96));
  return found.length ? found : [NEUTRAL_TINT];
}

/** A small developed picture, to show what a look does. */
export const previewArt = async (src: string, grade: Grade) => develop(await addressOf(src, 240), 240, grade);
