import type { Face } from "./types";

/** The lettering styles a card can speak in. `css` names the font variable set in the root layout. */
export const VOICES = {
  poster: { name: "Poster", css: "--font-antonio", weight: 700, caps: true, tracking: -0.012, leading: 1.02 },
  system: { name: "Modern", css: null, weight: 800, caps: false, tracking: -0.03, leading: 1 },
  book: { name: "Classic", css: "--font-caslon", weight: 700, caps: false, tracking: -0.02, leading: 1 },
  roman: { name: "Epic", css: "--font-cinzel", weight: 600, caps: true, tracking: 0.02, leading: 1.08 },
  deco: { name: "Palace", css: "--font-limelight", weight: 400, caps: false, tracking: 0, leading: 1.06 },
  script: { name: "Script", css: "--font-dafoe", weight: 400, caps: false, tracking: 0, leading: 1.12 },
  wide: { name: "Future", css: "--font-unbounded", weight: 700, caps: true, tracking: -0.02, leading: 1.1 },
  typed: { name: "Screenplay", css: "--font-courier", weight: 700, caps: false, tracking: -0.02, leading: 1.1 },
} as const satisfies Record<string, { name: string; css: string | null; weight: number; caps: boolean; tracking: number; leading: number }>;
export type VoiceId = keyof typeof VOICES;
export const VOICE_IDS = Object.keys(VOICES) as [VoiceId, ...VoiceId[]];

/** Apple's own face where it exists, Inter elsewhere. */
const SYSTEM = '-apple-system, BlinkMacSystemFont, "SF Pro Display"';

function family(css: string | null): string {
  const root = getComputedStyle(document.documentElement);
  // next/font appends a metric fallback backed by a local font. Loading it fails where that font is missing.
  const first = (name: string) => root.getPropertyValue(name).split(",")[0].trim();
  return css ? first(css) : `${SYSTEM}, ${first("--font-inter")}, sans-serif`;
}

const known = new Map<VoiceId, Face>();
export function faceOf(id: VoiceId): Face {
  let face = known.get(id);
  if (!face) {
    const { css, weight, caps, tracking, leading } = VOICES[id];
    face = { family: family(css), weight, caps, tracking, leading };
    known.set(id, face);
  }
  return face;
}
