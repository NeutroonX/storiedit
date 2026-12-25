import type { Box, Face, Stage, TextLayer, Typesetter } from "./types";

export type Align = "left" | "center" | "right" | "stagger";

interface Setting {
  lines: string[];
  size: number;
}

/** Splits words into exactly `count` lines so that the widest line is as narrow as possible. */
export function balance(widths: number[], space: number, count: number): number[] {
  const n = widths.length;
  const prefix = [0];
  for (const width of widths) prefix.push(prefix[prefix.length - 1] + width);
  const span = (from: number, to: number) => prefix[to] - prefix[from] + space * (to - from - 1);

  const best = Array.from({ length: count + 1 }, () => new Array<number>(n + 1).fill(Infinity));
  const cut = Array.from({ length: count + 1 }, () => new Array<number>(n + 1).fill(0));
  best[0][0] = 0;
  for (let line = 1; line <= count; line++) {
    for (let end = line; end <= n; end++) {
      for (let start = line - 1; start < end; start++) {
        const widest = Math.max(best[line - 1][start], span(start, end));
        if (widest < best[line][end]) {
          best[line][end] = widest;
          cut[line][end] = start;
        }
      }
    }
  }

  const breaks: number[] = [];
  for (let line = count, end = n; line > 0; line--) {
    end = cut[line][end];
    breaks.unshift(end);
  }
  return breaks;
}

/** Finds the line count that lets a headline be set largest inside the box. */
export function fitHeadline(
  type: Typesetter,
  text: string,
  face: Face,
  box: { w: number; h: number },
  options: { maxLines: number; maxSize: number; leading: number; tracking: number },
): Setting {
  const words = text.split(/\s+/).filter(Boolean);
  const at = 100;
  const widths = words.map((word) => type.width(word, face, at, options.tracking));
  const space = type.width(" ", face, at, options.tracking);
  const cap = type.cap(face);

  let chosen: Setting = { lines: [text], size: 0 };
  for (let count = 1; count <= Math.min(options.maxLines, words.length); count++) {
    const breaks = balance(widths, space, count);
    const lines = breaks.map((start, i) => words.slice(start, breaks[i + 1] ?? words.length).join(" "));
    const widest = Math.max(...lines.map((line) => type.width(line, face, at, options.tracking))) / at;
    const size = Math.min(options.maxSize, box.w / widest, box.h / (cap + (count - 1) * options.leading));
    if (size > chosen.size + 0.5) chosen = { lines, size };
  }
  return { lines: chosen.lines, size: Math.floor(chosen.size) };
}

export function wrap(type: Typesetter, text: string, face: Face, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n+/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && type.width(next, face, size) > width) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** Shrinks a passage to fit. When even the smallest size is too long, it ends with the last whole sentence, or at a word. */
export function fitPassage(
  type: Typesetter,
  text: string,
  face: Face,
  box: { w: number; h: number },
  options: { max: number; min: number; leading: number },
): Setting {
  for (let size = options.max; size >= options.min; size -= 2) {
    const lines = wrap(type, text, face, size, box.w);
    if (lines.length * size * options.leading <= box.h) return { lines, size };
  }
  const size = options.min;
  const room = Math.max(1, Math.floor(box.h / (size * options.leading)));
  const lines = wrap(type, text, face, size, box.w).slice(0, room);
  const close = text.startsWith("“") && text.endsWith("”") ? "”" : "";
  const shown = lines.join(" ");
  const sentences = /^.*[.!?…](?=\s)/.exec(shown)?.[0] ?? "";
  if (sentences.length > shown.length * 0.6) return { lines: wrap(type, sentences + close, face, size, box.w).slice(0, room), size };
  let last = lines[room - 1] ?? "";
  while (last.includes(" ") && type.width(`${last}…${close}`, face, size) > box.w) last = last.slice(0, last.lastIndexOf(" "));
  lines[room - 1] = `${last.replace(/[\s,.;:–—-]+$/, "")}…${close}`;
  return { lines, size };
}

export function ellipsize(type: Typesetter, text: string, face: Face, size: number, width: number): string {
  if (type.width(text, face, size) <= width) return text;
  let end = text.length;
  while (end > 1 && type.width(`${text.slice(0, end).trimEnd()}…`, face, size) > width) end--;
  return `${text.slice(0, end).trimEnd()}…`;
}

/** The person's own words and lettering win over the layout's. */
function worded(stage: Stage, id: string, text: string, face: Face) {
  const own = stage.words[id];
  return { text: own?.text ?? text, face: own?.voice ? stage.faceOf(own.voice) : face };
}

interface TextOptions {
  id: string;
  label: string;
  color?: string;
  align?: Align;
  face?: Face;
}

function place(stage: Stage, lines: string[], face: Face, size: number, width: number, align: Align, tracking = 0) {
  return lines.map((text, i) => {
    const slack = width - stage.type.width(text, face, size, tracking);
    if (align === "center") return { text, x: slack / 2 };
    if (align === "right") return { text, x: slack };
    if (align === "stagger") return { text, x: lines.length === 1 ? 0 : (slack * i) / (lines.length - 1) };
    return { text, x: 0 };
  });
}

/** A title in the card's display voice. The box hugs the capitals, so spacing below is exact. */
export function headline(
  stage: Stage,
  given: string,
  area: Box,
  options: TextOptions & { maxLines?: number; maxSize?: number; anchor?: "top" | "bottom" },
): TextLayer {
  const { text, face } = worded(stage, options.id, given, options.face ?? stage.head);
  const words = face.caps ? text.toLocaleUpperCase() : text;
  const { leading = 1, tracking = -0.02 } = face;
  const { lines, size } = fitHeadline(stage.type, words, face, area, {
    maxLines: options.maxLines ?? 3,
    maxSize: options.maxSize ?? 420,
    leading,
    tracking,
  });
  const cap = stage.type.cap(face) * size;
  const h = cap + (lines.length - 1) * leading * size;
  return {
    type: "text",
    id: options.id,
    label: options.label,
    box: { x: area.x, y: options.anchor === "bottom" ? area.y + area.h - h : area.y, w: area.w, h },
    lines: place(stage, lines, face, size, area.w, options.align ?? "left", tracking),
    face,
    size,
    leading: leading * size,
    tracking,
    color: options.color ?? stage.palette.ink,
    baseline: cap,
  };
}

function running(
  stage: Stage,
  { lines, size }: Setting,
  area: Box,
  face: Face,
  ratio: number,
  options: TextOptions & { anchor?: "top" | "bottom" | "middle" },
): TextLayer {
  const leading = size * ratio;
  const h = lines.length * leading;
  const slack = area.h - h;
  const offset = options.anchor === "bottom" ? slack : options.anchor === "middle" ? slack / 2 : 0;
  return {
    type: "text",
    id: options.id,
    label: options.label,
    box: { x: area.x, y: area.y + offset, w: area.w, h },
    lines: place(stage, lines, face, size, area.w, options.align ?? "left"),
    face,
    size,
    leading,
    tracking: 0,
    color: options.color ?? stage.palette.ink,
    baseline: (leading + stage.type.cap(face) * size) / 2,
  };
}

export function passage(
  stage: Stage,
  given: string,
  area: Box,
  options: TextOptions & { max: number; min: number; leading?: number; anchor?: "top" | "bottom" | "middle" },
): TextLayer {
  const { text, face } = worded(stage, options.id, given, options.face ?? stage.body);
  const leading = options.leading ?? 1.32;
  const setting = fitPassage(stage.type, text, face, area, { max: options.max, min: options.min, leading });
  return running(stage, setting, area, face, leading, options);
}

/** One line at a fixed size, cut with an ellipsis if it runs out of room. */
export function line(
  stage: Stage,
  given: string,
  at: { x: number; y: number; w: number },
  options: TextOptions & { size: number },
): TextLayer {
  const { text, face } = worded(stage, options.id, given, options.face ?? stage.body);
  const lines = [ellipsize(stage.type, text, face, options.size, at.w)];
  return running(stage, { lines, size: options.size }, { ...at, h: options.size * 1.3 }, face, 1.3, options);
}
