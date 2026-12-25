import type { DiaryEntry, FilmDetails } from "@/lib/film/types";
import type { Point } from "@/lib/geo/globe";
import type { MarkId } from "./marks";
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

/** How a layer comes in. Without one it rises into place. */
export type Enter = "fade" | "zoom" | "left" | "right";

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
  enter?: Enter;
  /** Seconds at which it starts to come in, and how long that takes. Without a start, layers take turns. */
  at?: number;
  takes?: number;
  /** Seconds at which it is gone again. The still picture leaves it out. */
  until?: number;
  /** How far it travels while the card plays, in card units and along its own turn. The still picture shows it halfway. */
  drift?: { x?: number; y?: number };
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
  /** Its fades let what is behind show through, where they would otherwise turn to ground. */
  melts?: boolean;
  /** Seen through the letters of the text layer with this id, and only faintly around them. */
  through?: { text: string; around: number };
  /** Opacity of a fine light line around it, which keeps the edge of a dark picture on a dark ground. */
  rim?: number;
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
  /** Width of a line in the text's colour around letters that a picture is seen through. */
  edge?: number;
  /** Counts up to this number while it comes in, growing from the left, the middle or the right. */
  counts?: { to: number; from: "left" | "center" | "right" };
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
  /** Cuts the ends of such a ring straight, where they are round otherwise. */
  cut?: boolean;
  /** Slanted bars of a second colour, for the clapperboard. */
  slants?: string;
  shadow?: boolean;
  grows?: "up" | "right" | "round";
}

export interface StarsLayer extends LayerBase {
  type: "stars";
  rating: number;
  color: string;
  /** Also draws the stars that were not earned, as outlines. */
  outlined?: boolean;
}

/** The countdown that opens an old film: a clock hand sweeps once for every number. */
export interface LeaderLayer extends LayerBase {
  type: "leader";
  from: number;
  /** Seconds a number stays. */
  each: number;
  color: string;
}

/** A number whose figures go on legs of their own, along the lower edge of the box or on a strip of film that lies there. */
export interface WalkLayer extends LayerBase {
  type: "walk";
  figures: string;
  /** Counts up to the number on the way in. */
  counts?: boolean;
  /** Height of a figure drawn at its natural proportions, and the middle of each from the left of the box. */
  size: number;
  spots: number[];
  ink: string;
  /** Colour of the legs on the far side, of the boots and of their soles. */
  far: string;
  boots: string;
  sole: string;
  /** Seconds at which they set off, this far to the left of their place. Without it they are there from the start. */
  enters?: number;
  from?: number;
  /** They stop at their place, where they walk on otherwise while the ground rolls away under them. */
  stands?: boolean;
  strip?: { h: number; pictures: string[]; color: string; hole: string };
}

/** The Earth in dots, with a route from country to country. It turns along with the route and then rests. */
export interface GlobeLayer extends LayerBase {
  type: "globe";
  /** Colour of the countries on the route. The rest of the land is drawn in `ink`. */
  color: string;
  ink: string;
  /** In the order in which they are reached. */
  route: (Point & { code: string })[];
  /** Seconds at which the route sets off and at which it arrives. */
  flight: { from: number; to: number };
  /** The point that faces the reader in the end. */
  view: Point;
}

/** Rows of cinema seats, seen from the back of the room and lit by the screen in front. All but one are empty. */
export interface SeatsLayer extends LayerBase {
  type: "seats";
  rows: number;
  /** The row of the taken seat, which is in the middle. The first is 0. */
  taken: number;
  /** Colour of the taken seat, and of the light on the others. */
  color: string;
  light: string;
  /** Seconds at which the screen lights the room, how long it takes, and when the seat is taken. */
  lit: { from: number; takes: number; taken: number };
}

/** A logo. */
export interface MarkLayer extends LayerBase {
  type: "mark";
  mark: MarkId;
}

export type Layer = ArtLayer | TextLayer | ShapeLayer | StarsLayer | LeaderLayer | GlobeLayer | MarkLayer | WalkLayer | SeatsLayer;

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
