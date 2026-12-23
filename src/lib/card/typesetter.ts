import type { Face, Typesetter } from "./types";
import { faceOf, type VoiceId } from "./voices";

export const fontString = (face: Face, size: number) => `${face.weight} ${size}px ${face.family}`;

/** Safari draws canvas text without letter spacing, so layout must not count on it. */
export const canTrack = () => "letterSpacing" in CanvasRenderingContext2D.prototype;

const loading = new Map<string, Promise<unknown>>();

/** Text is measured, so nothing can be laid out before its face has loaded. Only the faces in use are fetched. */
export async function loadFaces(voices: Iterable<VoiceId>): Promise<void> {
  const body = faceOf("system").family;
  const faces: Face[] = [{ family: body, weight: 500 }, { family: body, weight: 700 }];
  for (const id of voices) {
    const face = faceOf(id);
    faces.push(face);
    if (id === "poster") faces.push({ ...face, weight: 400 });
    if (id === "book") faces.push({ ...face, weight: 500 });
  }
  await Promise.all(
    faces.map((face) => {
      const font = fontString(face, 40);
      let pending = loading.get(font);
      if (!pending) loading.set(font, (pending = document.fonts.load(font, "Aa0½é")));
      return pending;
    }),
  );
}

let shared: Typesetter | undefined;
export function typesetter(): Typesetter {
  return (shared ??= createTypesetter());
}

function createTypesetter(): Typesetter {
  const ctx = document.createElement("canvas").getContext("2d")!;
  const tracks = canTrack();
  const caps = new Map<string, number>();
  const widths = new Map<string, number>();
  const REFERENCE = 200;
  return {
    width(text, face, size, tracking = 0) {
      const font = fontString(face, REFERENCE);
      const key = `${font}|${text}`;
      let natural = widths.get(key);
      if (natural === undefined) {
        ctx.font = font;
        natural = ctx.measureText(text).width / REFERENCE;
        if (widths.size > 4000) widths.clear();
        widths.set(key, natural);
      }
      return natural * size + (tracks ? text.length * tracking * size : 0);
    },
    cap(face) {
      const font = fontString(face, REFERENCE);
      let cap = caps.get(font);
      if (cap === undefined) {
        ctx.font = font;
        cap = ctx.measureText("H").actualBoundingBoxAscent / REFERENCE;
        caps.set(font, cap);
      }
      return cap;
    },
  };
}
