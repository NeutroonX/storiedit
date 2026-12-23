import type { Message } from "@/lib/i18n";
import type { Box, FormatId } from "./types";

interface Format {
  id: FormatId;
  name: string;
  use: Message;
  w: number;
  h: number;
  inset: { x: number; top: number; bottom: number };
}

export const FORMATS: Record<FormatId, Format> = {
  story: { id: "story", name: "9:16", use: "Stories", w: 1080, h: 1920, inset: { x: 72, top: 170, bottom: 190 } },
  portrait: { id: "portrait", name: "4:5", use: "Feed", w: 1080, h: 1350, inset: { x: 64, top: 64, bottom: 64 } },
  square: { id: "square", name: "1:1", use: "Square", w: 1080, h: 1080, inset: { x: 60, top: 60, bottom: 60 } },
  wide: { id: "wide", name: "16:9", use: "Wide", w: 1920, h: 1080, inset: { x: 96, top: 84, bottom: 84 } },
};

export function safeArea(id: FormatId): Box {
  const { w, h, inset } = FORMATS[id];
  return { x: inset.x, y: inset.top, w: w - inset.x * 2, h: h - inset.top - inset.bottom };
}
