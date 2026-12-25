import type { DiaryEntry, FilmDetails } from "@/lib/film/types";
import type { VoiceId } from "./voices";

export type { VoiceId };
export type FormatId = "story" | "portrait" | "square" | "wide";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Face {
  family: string;
  weight: number;
  /** Headlines in this face are set in capitals. */
  caps?: boolean;
  /** Letter spacing and line height for headlines, as shares of the size. */
  tracking?: number;
  leading?: number;
}

/** Text metrics are injected so layout runs the same in the browser and in tests. */
export interface Typesetter {
  width(text: string, face: Face, size: number, tracking?: number): number;
  /** Height of a capital, as a share of the font size. */
  cap(face: Face): number;
}

export interface Palette {
  ground: string;
  ink: string;
  dim: string;
  tint: string;
  /** Text set on top of a tint-coloured surface. */
  onTint: string;
  /** Shadow colour of tinted art. */
  shade: string;
}

export interface Crop {
  /** Focal point, 0 to 1. */
  x: number;
  y: number;
  zoom: number;
}

interface LayerBase {
  id: string;
  /** Name shown in the studio when the layer is selected. */
  label: string;
  box: Box;
  /** Fixed layers belong to the ground and cannot be dragged. */
  fixed?: boolean;
  /** Drawn after the card's frame, and so on top of it. */
  overFrame?: boolean;
  /** Degrees, around the middle of the box. */
  rotate?: number;
}

export type Treatment = "plain" | "tinted" | "soft";

export interface Fade {
  edge: "top" | "bottom" | "left" | "right";
  /** Share of the box, measured from that edge, over which the art turns to ground. */
  reach: number;
  /** Share of the reach that is already solid ground. */
  solid?: number;
  /** What the art turns to, where that is not the card's ground. */
  into?: string;
}

export interface ArtLayer extends LayerBase {
  type: "art";
  src: string;
  treatment: Treatment;
  crop: Crop;
  fades?: Fade[];
  radius?: number;
  shadow?: boolean;
  dim?: number;
  /** The picture fills this area instead, and the box is a window onto it. */
  scene?: Box;
  /** Shows the whole picture, as for a title's lettering. A colour turns it into a silhouette. */
  whole?: { align: "left" | "center" | "right"; ink?: string };
}

export interface TextLayer extends LayerBase {
  type: "text";
  lines: { text: string; x: number }[];
  face: Face;
  size: number;
  leading: number;
  tracking: number;
  color: string;
  /** Baseline of the first line, from the top of the box. */
  baseline: number;
  /** A rubber-stamp border around the words. */
  stamped?: boolean;
  /** Opacity of the words. */
  alpha?: number;
  /** A soft shadow that keeps small words readable on any picture. */
  shadow?: boolean;
}

export interface ShapeLayer extends LayerBase {
  type: "shape";
  color: string;
  /** Opacity of the fill. */
  alpha?: number;
  radius?: number;
  /** Width of an outline drawn in place of a fill. */
  stroke?: number;
  /** Bite taken out of both sides, for the ticket. */
  notch?: { y: number; r: number };
  /** Opacity at both ends of a shade, which runs from the top down or, `slanted`, from corner to corner. */
  veil?: { from: number; to: number; start?: number; end?: number; slanted?: boolean };
  /** Draws the outline as a ring from the top on, this share of the way round. */
  arc?: number;
  /** Slanted bars of a second colour, for the clapperboard. */
  slants?: string;
  shadow?: boolean;
  grows?: "up" | "right";
}

export interface StarsLayer extends LayerBase {
  type: "stars";
  rating: number;
  color: string;
  /** Also draws the stars that were not earned, as outlines. */
  outlined?: boolean;
}

export type Layer = ArtLayer | TextLayer | ShapeLayer | StarsLayer;

export interface Toggles {
  review: boolean;
  rating: boolean;
  date: boolean;
  credits: boolean;
  rewatch: boolean;
  handle: boolean;
}

export type RatingStyle = "stars" | "outlined" | "number";

/** Changes to what a layer says. They follow the film from one layout to the next. */
export interface Wording {
  text?: string;
  voice?: VoiceId;
}
export type Words = Record<string, Wording>;

export interface Extra {
  id: string;
  kind: "text" | "stamp";
}

export interface CardFrame {
  /** Width of the border and rounding of the picture inside it, in card units. */
  width: number;
  radius: number;
  color: string;
}

export interface Logo {
  src: string;
  w: number;
  h: number;
}

export interface Stage {
  w: number;
  h: number;
  format: FormatId;
  /** Area kept clear of the edges and of the apps' own story controls. */
  safe: Box;
  palette: Palette;
  head: Face;
  body: Face;
  strong: Face;
  faceOf: (voice: VoiceId) => Face;
  type: Typesetter;
  show: Toggles;
  rating: RatingStyle;
  /** Set when the title is shown in the film's own lettering. */
  logo: Logo | null;
  words: Words;
  /** A drawn background stands behind the card, so a layout leaves out its field of colour and sets words over it in ink. */
  drawn: boolean;
  handle: string | null;
}

export interface FilmSubject {
  entry: DiaryEntry;
  details: FilmDetails | null;
  poster: string | null;
  still: string | null;
  quote: string | null;
}

export interface SetSubject {
  title: string;
  films: DiaryEntry[];
}

/** Changes to where a layer is and how it looks, kept per layout and shape. */
export interface LayerEdit {
  dx: number;
  dy: number;
  scale: number;
  rotate?: number;
  opacity?: number;
  color?: string;
  /** Behind or in front of the other layers. */
  depth?: -1 | 1;
  hidden?: boolean;
  crop?: Crop;
}

export type Edits = Record<string, LayerEdit>;
