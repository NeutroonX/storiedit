import { isPhoto } from "@/lib/photos";

/**
 * Artwork the app draws itself. Everything needed to draw it is in its name, so it is kept,
 * undone and shared exactly like the address of a found picture.
 */
const PREFIX = "made:";

export const COVERS = {
  keyArt: "Key art",
  twoTone: "Two-tone",
  letters: "Through letters",
  gallery: "Gallery",
  porthole: "Porthole",
  slices: "Sliced",
  sundown: "Sundown",
  paperCut: "Paper cut",
  paperback: "Paperback",
  grid: "International",
  newsprint: "Front page",
  echo: "Echo",
  double: "Double",
  quiet: "Quiet",
} as const;

export const BACKGROUNDS = {
  black: "Pure black",
  spotlight: "Spotlight",
  curtain: "Curtain",
  projector: "Projector",
  halo: "Eclipse",
  blinds: "Blinds",
  aurora: "Aurora",
  horizon: "Horizon",
  bokeh: "City lights",
  rain: "Neon rain",
  stars: "Night sky",
  rays: "Rays",
  deco: "Picture palace",
  rings: "Vinyl",
  leader: "Countdown",
  waves: "Contours",
  dots: "Dots",
} as const;

export type CoverId = keyof typeof COVERS;
export type BackgroundId = keyof typeof BACKGROUNDS;
export const COVER_IDS = Object.keys(COVERS) as CoverId[];
export const BACKGROUND_IDS = Object.keys(BACKGROUNDS) as BackgroundId[];

export interface Made {
  style: CoverId | BackgroundId;
  color: string;
  /** The rest is for covers only. */
  title: string;
  credit: string;
  /** The picture it is built from. */
  picture: string | null;
}

export const isMade = (src: string) => src.startsWith(PREFIX);

export function nameMade({ style, color, title = "", credit = "", picture = null }: Pick<Made, "style" | "color"> & Partial<Made>): string {
  const parts = new URLSearchParams({ s: style, c: color });
  if (title) parts.set("t", title);
  if (credit) parts.set("b", credit);
  if (picture) parts.set("p", picture);
  return PREFIX + parts;
}

/** Null for anything that is not a well-formed name, since names also arrive inside shared links. */
export function readMade(src: string): Made | null {
  if (!isMade(src)) return null;
  const parts = new URLSearchParams(src.slice(PREFIX.length));
  const style = parts.get("s") ?? "";
  const color = parts.get("c") ?? "";
  if (!(Object.hasOwn(COVERS, style) || Object.hasOwn(BACKGROUNDS, style)) || !/^#[0-9a-f]{6}$/i.test(color)) return null;
  const picture = parts.get("p");
  if (picture && isMade(picture)) return null;
  return { style: style as Made["style"], color, title: parts.get("t") ?? "", credit: parts.get("b") ?? "", picture };
}

/** The found picture behind some artwork, for places that cannot draw. */
export const foundPicture = (src: string | null): string | null => (src && isMade(src) ? (readMade(src)?.picture ?? null) : src);

/** Whether artwork is, or is built from, a picture that exists only on this device. */
export const holdsPhoto = (src: string | null) => isPhoto(foundPicture(src) ?? "");
