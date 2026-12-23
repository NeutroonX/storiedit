import { buildPalette } from "../color";
import type { VoiceId } from "../voices";
import type { CoverId } from "./name";
import { clear, disc, down, fill, lay, letter, shape, stackLetters, tone, type CoverPen } from "./pen";

/** Covers are drawn on a sheet of 1000 by 1500. */
export const WIDE = 1000;
export const TALL = 1500;
const EDGE = 70;
const INNER = WIDE - EDGE * 2;
const BLACK = "#000000";
const PAPER = "#f1ece1";
const PRINT = "#17140f";
const GREY = { saturation: -1, contrast: 0.2 };

/** Lays the film's picture, or a wash of the cover's colour where there is none. */
async function picture(pen: CoverPen, x: number, y: number, w: number, h: number, look?: Parameters<CoverPen["picture"]>[0], focus?: number) {
  const found = await pen.picture(look);
  if (found) lay(pen.ctx, found, x, y, w, h, focus);
  else fill(pen.ctx, down(pen.ctx, y, y + h, [[0, tone(pen.color, 0.62)], [1, tone(pen.color, 0.18, 1, -30)]]), x, y, w, h);
}

const twoToned = (color: string) => ({ duotone: 1, contrast: 0.12, shadow: tone(color, 0.13, 0.7, -40), light: tone(color, 0.86) });

interface Cover {
  /** Lettering it is set in, so that only those faces are fetched. */
  voices: VoiceId[];
  draw: (pen: CoverPen) => Promise<void> | void;
}

const drawings: Record<CoverId, Cover> = {
  keyArt: {
    voices: ["poster", "system"],
    async draw(pen) {
      const { ctx, title, credit } = pen;
      await picture(pen, 0, 0, WIDE, TALL, { contrast: 0.08, vignette: 0.3 });
      fill(ctx, down(ctx, 640, TALL, [[0, "rgb(0 0 0 / 0)"], [0.6, "rgb(0 0 0 / 0.82)"], [1, BLACK]]), 0, 640, WIDE, TALL - 640);
      const { top } = letter(ctx, title, { voice: "poster", x: EDGE, y: 900, w: INNER, h: 460, color: "#ffffff", align: "center", sit: "bottom", lines: 3, size: 250 });
      letter(ctx, credit, { voice: "system", x: EDGE, y: 1392, w: INNER, h: 30, color: "rgb(255 255 255 / 0.8)", align: "center", lines: 1, size: 32 });
      fill(ctx, pen.color, WIDE / 2 - 45, top - 46, 90, 6);
    },
  },

  twoTone: {
    voices: ["poster", "system"],
    async draw(pen) {
      const { ctx, color, title, credit } = pen;
      await picture(pen, 0, 0, WIDE, TALL, twoToned(color));
      fill(ctx, down(ctx, 0, 760, [[0, clear(tone(color, 0.13, 0.7, -40), 0.92)], [0.5, clear(tone(color, 0.13, 0.7, -40), 0.45)], [1, clear(tone(color, 0.13), 0)]]), 0, 0, WIDE, 760);
      fill(ctx, down(ctx, 1230, TALL, [[0, clear(tone(color, 0.13), 0)], [1, clear(tone(color, 0.13, 0.7, -40), 0.9)]]), 0, 1230, WIDE, TALL - 1230);
      letter(ctx, title, { voice: "poster", x: EDGE, y: EDGE, w: INNER, h: 620, color: tone(color, 0.95, 0.3), lines: 4, size: 330 });
      letter(ctx, credit, { voice: "system", x: EDGE, y: 1390, w: INNER, h: 32, color: tone(color, 0.96, 0.25), lines: 1, size: 34 });
    },
  },

  letters: {
    voices: ["poster", "system"],
    async draw(pen) {
      const { ctx, title, credit } = pen;
      // The words are cut out first, and the picture is then laid only where they are.
      ctx.clearRect(0, 0, WIDE, TALL);
      const foot = stackLetters(ctx, title, "poster", { x: 60, y: 90, w: WIDE - 120, h: 1230 });
      ctx.globalCompositeOperation = "source-in";
      await picture(pen, 0, 0, WIDE, TALL, { exposure: 0.3, saturation: 0.2, fade: 0.5 });
      ctx.globalCompositeOperation = "destination-over";
      fill(ctx, BLACK, 0, 0, WIDE, TALL);
      ctx.globalCompositeOperation = "source-over";
      letter(ctx, credit, { voice: "system", x: EDGE, y: Math.min(1400, foot + 60), w: INNER, h: 32, color: "rgb(255 255 255 / 0.72)", align: "center", lines: 1, size: 32 });
    },
  },

  gallery: {
    voices: ["system"],
    async draw(pen) {
      const { ctx, color, title, credit } = pen;
      fill(ctx, PAPER, 0, 0, WIDE, TALL);
      await picture(pen, EDGE, EDGE, INNER, 1060);
      const { foot } = letter(ctx, title, { voice: "system", x: EDGE, y: 1190, w: INNER, h: 170, color: PRINT, lines: 2, size: 104 });
      letter(ctx, credit, { voice: "system", x: EDGE, y: foot + 34, w: INNER, h: 28, color: "#6d675c", lines: 1, size: 31 });
      disc(ctx, WIDE - EDGE - 20, 1415, 20);
      ctx.fillStyle = tone(color, 0.6);
      ctx.fill();
    },
  },

  porthole: {
    voices: ["wide", "system"],
    async draw(pen) {
      const { ctx, color, title, credit } = pen;
      const ink = buildPalette(color).onTint;
      fill(ctx, color, 0, 0, WIDE, TALL);
      disc(ctx, 500, 545, 440);
      ctx.fillStyle = clear(ink, 0.14);
      ctx.fill();
      ctx.save();
      disc(ctx, 500, 545, 395);
      ctx.clip();
      await picture(pen, 105, 150, 790, 790, GREY);
      ctx.restore();
      letter(ctx, title, { voice: "wide", x: EDGE, y: 1060, w: INNER, h: 270, color: ink, align: "center", sit: "middle", lines: 3, size: 130 });
      letter(ctx, credit, { voice: "system", x: EDGE, y: 1395, w: INNER, h: 30, color: ink, align: "center", lines: 1, size: 32 });
    },
  },

  slices: {
    voices: ["poster", "system"],
    async draw(pen) {
      const { ctx, color, title, credit, random } = pen;
      const COUNT = 7;
      const w = WIDE / COUNT;
      fill(ctx, BLACK, 0, 0, WIDE, TALL);
      const looks = [await pen.picture({ contrast: 0.1 }), await pen.picture(twoToned(color))];
      for (let i = 0; i < COUNT; i++) {
        const top = 70 + random() * 170;
        const picked = looks[i % 3 === 1 ? 1 : 0];
        ctx.save();
        ctx.beginPath();
        ctx.rect(i * w + 6, top, w - 12, 960);
        ctx.clip();
        if (picked) lay(ctx, picked, 0, top - 70, WIDE, 1130);
        else fill(ctx, tone(color, 0.25 + 0.08 * i), 0, 0, WIDE, TALL);
        ctx.restore();
      }
      letter(ctx, title, { voice: "poster", x: EDGE, y: 1235, w: INNER, h: 140, color: "#ffffff", sit: "bottom", lines: 2, size: 170 });
      letter(ctx, credit, { voice: "system", x: EDGE, y: 1410, w: INNER, h: 28, color: tone(color, 0.8), lines: 1, size: 30 });
    },
  },

  sundown: {
    voices: ["wide", "system"],
    draw({ ctx, color, title, credit, random }) {
      fill(ctx, down(ctx, 0, 1150, [[0, tone(color, 0.16, 1, -50)], [0.55, tone(color, 0.45, 1, -15)], [1, tone(color, 0.8, 1, 35)]]), 0, 0, WIDE, TALL);
      disc(ctx, 500, 800, 290);
      ctx.fillStyle = tone(color, 0.93, 0.7, 45);
      ctx.fill();
      for (let layer = 0; layer < 4; layer++) {
        const [a, b] = [random() * 6, random() * 6];
        ctx.beginPath();
        ctx.moveTo(0, TALL);
        for (let x = 0; x <= WIDE; x += 10) {
          ctx.lineTo(x, 905 + layer * 120 + Math.sin(x / (190 - layer * 22) + a) * 58 + Math.sin(x / 71 + b) * 17);
        }
        ctx.lineTo(WIDE, TALL);
        ctx.fillStyle = tone(color, 0.36 - layer * 0.105, 1, -30);
        ctx.fill();
      }
      letter(ctx, title, { voice: "wide", x: EDGE, y: 105, w: INNER, h: 330, color: "#ffffff", align: "center", sit: "middle", lines: 3, size: 140 });
      letter(ctx, credit, { voice: "system", x: EDGE, y: 1400, w: INNER, h: 30, color: tone(color, 0.85, 0.6), align: "center", lines: 1, size: 32 });
    },
  },

  paperCut: {
    voices: ["poster", "system"],
    draw({ ctx, color, title, credit, random }) {
      const rough = (points: [number, number][]) => shape(ctx, points.map(([x, y]) => [x + (random() - 0.5) * 34, y + (random() - 0.5) * 34]));
      fill(ctx, tone(color, 0.62, 1.15), 0, 0, WIDE, TALL);
      ctx.fillStyle = PRINT;
      for (let i = 0; i < 9; i++) {
        const angle = -Math.PI * (0.04 + (i / 8) * 0.92);
        const [long, half] = [430 + random() * 420, 0.04 + random() * 0.045];
        rough([[500, 860], [500 + Math.cos(angle - half) * long, 860 + Math.sin(angle - half) * long], [500 + Math.cos(angle + half) * long, 860 + Math.sin(angle + half) * long]]);
        ctx.fill();
      }
      rough([[330, 690], [655, 650], [735, 860], [600, 1010], [355, 975]]);
      ctx.fill();
      ctx.fillStyle = tone(color, 0.8, 0.9, 50);
      rough([[425, 770], [585, 748], [612, 868], [470, 905]]);
      ctx.fill();
      ctx.fillStyle = PAPER;
      rough([[60, 1075], [930, 1035], [955, 1375], [85, 1410]]);
      ctx.fill();
      letter(ctx, title, { voice: "poster", x: 135, y: 1105, w: 730, h: 180, color: PRINT, sit: "middle", lines: 2, size: 170 });
      letter(ctx, credit, { voice: "system", x: 135, y: 1318, w: 730, h: 28, color: PRINT, lines: 1, size: 30 });
    },
  },

  paperback: {
    voices: ["book", "system"],
    async draw(pen) {
      const { ctx, color, title, credit } = pen;
      const cover = tone(color, 0.48, 1.1);
      fill(ctx, cover, 0, 0, WIDE, TALL);
      fill(ctx, PAPER, 0, 330, WIDE, 400);
      await picture(pen, 0, 730, WIDE, 640, { duotone: 1, shadow: tone(color, 0.16), light: PAPER, contrast: 0.15 });
      letter(ctx, title, { voice: "book", x: EDGE, y: 385, w: INNER, h: 215, color: PRINT, align: "center", sit: "middle", lines: 2, size: 150 });
      letter(ctx, credit, { voice: "system", x: EDGE, y: 645, w: INNER, h: 28, color: PRINT, align: "center", lines: 1, size: 31 });
      shape(ctx, Array.from({ length: 10 }, (_, i): [number, number] => {
        const [angle, r] = [(i / 5 - 0.5) * Math.PI, i % 2 ? 31 : 76];
        return [500 + Math.cos(angle) * r, 172 + Math.sin(angle) * r];
      }));
      ctx.fillStyle = PAPER;
      ctx.fill();
    },
  },

  grid: {
    voices: ["system"],
    async draw(pen) {
      const { ctx, color, title, credit } = pen;
      fill(ctx, "#ece9e2", 0, 0, WIDE, TALL);
      ctx.save();
      ctx.translate(560, 500);
      ctx.rotate(-0.21);
      fill(ctx, tone(color, 0.58, 1.2), -760, -330, 1700, 170);
      await picture(pen, -360, -330, 780, 780, GREY);
      fill(ctx, PRINT, -760, 480, 1700, 26);
      ctx.restore();
      letter(ctx, title, { voice: "system", x: EDGE, y: 1150, w: INNER, h: 215, color: PRINT, sit: "bottom", lines: 3, size: 170, lower: true });
      letter(ctx, credit, { voice: "system", x: EDGE, y: 1400, w: INNER, h: 28, color: PRINT, lines: 1, size: 30, lower: true });
    },
  },

  newsprint: {
    voices: ["book", "typed"],
    async draw(pen) {
      const { ctx, color, title, credit } = pen;
      fill(ctx, "#e9e2d0", 0, 0, WIDE, TALL);
      fill(ctx, PRINT, EDGE, 64, INNER, 8);
      const { foot } = letter(ctx, title, { voice: "book", x: EDGE, y: 108, w: INNER, h: 330, color: PRINT, align: "center", lines: 3, size: 230 });
      fill(ctx, PRINT, EDGE, foot + 46, INNER, 3);
      letter(ctx, credit, { voice: "typed", x: EDGE, y: foot + 72, w: INNER, h: 24, color: PRINT, align: "center", lines: 1, size: 30 });
      fill(ctx, PRINT, EDGE, foot + 118, INNER, 3);
      const top = foot + 152;
      await picture(pen, EDGE, top, INNER, 1330 - top, { ...GREY, halftone: 0.75, fade: 0.1 });
      fill(ctx, tone(color, 0.52, 1.2), EDGE, 1364, INNER, 66);
    },
  },

  echo: {
    voices: ["poster", "system"],
    draw({ ctx, color, title, credit }) {
      fill(ctx, BLACK, 0, 0, WIDE, TALL);
      // The first row shows how tall one is; the rest fill the sheet.
      const first = letter(ctx, title, { voice: "poster", x: 50, y: 60, w: WIDE - 100, h: 380, color, align: "center", lines: 1, size: 420, outline: 3 });
      const pitch = Math.max(40, (first.foot - first.top) * 1.18);
      const rows = Math.max(1, Math.floor((1330 - first.top) / pitch));
      for (let i = 1; i < rows; i++) {
        const solid = i === Math.floor(rows / 2);
        letter(ctx, title, { voice: "poster", x: 50, y: 60 + i * pitch, w: WIDE - 100, h: 380, color: solid ? tone(color, 0.9, 0.6) : clear(color, 1 - Math.abs(i - rows / 2) / rows), align: "center", lines: 1, size: 420, outline: solid ? undefined : 3 });
      }
      letter(ctx, credit, { voice: "system", x: EDGE, y: 1412, w: INNER, h: 28, color: "rgb(255 255 255 / 0.7)", align: "center", lines: 1, size: 30 });
    },
  },

  double: {
    voices: ["roman", "system"],
    async draw(pen) {
      const { ctx, color, title, credit } = pen;
      await picture(pen, 0, 0, WIDE, 750, GREY);
      ctx.save();
      ctx.translate(WIDE, TALL);
      ctx.rotate(Math.PI);
      await picture(pen, 0, 0, WIDE, 750, twoToned(color));
      ctx.restore();
      fill(ctx, BLACK, 0, 605, WIDE, 290);
      letter(ctx, title, { voice: "roman", x: EDGE, y: 645, w: INNER, h: 140, color: "#ffffff", align: "center", sit: "middle", lines: 2, size: 110 });
      letter(ctx, credit, { voice: "system", x: EDGE, y: 830, w: INNER, h: 26, color: tone(color, 0.8), align: "center", lines: 1, size: 28 });
    },
  },

  quiet: {
    voices: ["roman", "system"],
    async draw(pen) {
      const { ctx, color, title, credit } = pen;
      fill(ctx, BLACK, 0, 0, WIDE, TALL);
      await picture(pen, 230, 420, 540, 400, { fade: 0.12 });
      const { foot } = letter(ctx, title, { voice: "roman", x: 150, y: 900, w: 700, h: 150, color: "#ffffff", align: "center", lines: 3, size: 58 });
      letter(ctx, credit, { voice: "system", x: 150, y: foot + 40, w: 700, h: 24, color: tone(color, 0.72), align: "center", lines: 1, size: 26 });
    },
  },
};

export const voicesOf = (id: CoverId) => drawings[id].voices;

export async function drawCover(id: CoverId, pen: CoverPen) {
  await drawings[id].draw(pen);
}
