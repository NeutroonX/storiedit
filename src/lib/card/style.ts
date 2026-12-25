import { NEUTRAL, type Grade } from "@/lib/engine/grade";
import { NO_EDIT } from "./paint";
import type { CardFrame, Edits, Extra, RatingStyle, Toggles, Treatment, Words } from "./types";
import type { VoiceId } from "./voices";

/** Every choice that shapes a card besides its film and its layout. */
export interface Style {
  voice: VoiceId;
  tint: string;
  show: Toggles;
  rating: RatingStyle;
  /** Null leaves the background as the layout wants it. */
  treatment: Treatment | null;
  grade: Grade;
  frame: CardFrame | null;
  words: Words;
  extras: Extra[];
  /** A drawn background that takes the place of the layout's own, or null. */
  ground: string | null;
  watermark: boolean;
}

export const WATERMARK = "watermark";

/** Hiding the watermark holds for the whole card, while other edits belong to one layout and shape. */
export const withWatermark = (edits: Edits, shown: boolean): Edits =>
  shown ? edits : { ...edits, [WATERMARK]: { ...(edits[WATERMARK] ?? NO_EDIT), hidden: true } };

export const PLAIN: Omit<Style, "tint"> = {
  voice: "poster",
  show: { review: true, rating: true, date: true, credits: true, rewatch: true, handle: true },
  rating: "stars",
  treatment: null,
  grade: NEUTRAL,
  frame: null,
  words: {},
  extras: [],
  ground: null,
  watermark: true,
};
