import type { BackgroundId } from "./name";
import { across, around, clear, disc, down, fill, grain, shape, tone, type Pen } from "./pen";

/** Backgrounds are drawn on a square of 1000 by 1000. Cards cut their own shape from its middle. */
export const SIDE = 1000;
const BLACK = "#000000";
const all = (pen: Pen, style: string | CanvasGradient) => fill(pen.ctx, style, 0, 0, SIDE, SIDE);

/** Nested cones, each faint, which together give a beam a soft edge. */
function beam({ ctx, color }: Pen, from: [number, number], left: [number, number], right: [number, number], strength: number) {
  const STEPS = 14;
  const [x, y] = from;
  const middle: [number, number] = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
  const reach = Math.hypot(middle[0] - x, middle[1] - y);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = around(ctx, x, y, 0, reach, [[0, clear(tone(color, 0.9, 0.5), strength / 5)], [0.4, clear(color, strength / 11)], [1, clear(color, 0)]]);
  for (let i = 1; i <= STEPS; i++) {
    const share = i / STEPS;
    const toward = ([a, b]: [number, number]): [number, number] => [middle[0] + (a - middle[0]) * share, middle[1] + (b - middle[1]) * share];
    shape(ctx, [from, toward(left), toward(right)]);
    ctx.fill();
  }
  ctx.restore();
}

const drawings: Record<BackgroundId, (pen: Pen) => void> = {
  black: () => undefined,

  spotlight(pen) {
    const { ctx, color } = pen;
    beam(pen, [500, -60], [130, 960], [870, 960], 0.9);
    ctx.save();
    ctx.translate(500, 900);
    ctx.scale(1, 0.24);
    fill(ctx, around(ctx, 0, 0, 0, 420, [[0, clear(tone(color, 0.85, 0.7), 0.75)], [0.55, clear(color, 0.35)], [1, clear(color, 0)]]), -500, -500, 1000, 1000);
    ctx.restore();
  },

  curtain(pen) {
    const { ctx, color, random } = pen;
    for (let x = -20; x < SIDE; ) {
      const w = 34 + random() * 46;
      const peak = 0.36 + random() * 0.1;
      fill(ctx, across(ctx, x, x + w, [[0, tone(color, 0.1)], [0.35, tone(color, peak)], [0.55, tone(color, peak * 0.8)], [1, tone(color, 0.07)]]), x, 0, w + 1, SIDE);
      x += w;
    }
    all(pen, down(ctx, 0, SIDE, [[0, "rgb(0 0 0 / 0.75)"], [0.25, "rgb(0 0 0 / 0.1)"], [0.6, "rgb(0 0 0 / 0.25)"], [1, "rgb(0 0 0 / 0.9)"]]));
    all(pen, around(ctx, 500, 420, 180, 780, [[0, "rgb(0 0 0 / 0)"], [1, "rgb(0 0 0 / 0.75)"]]));
  },

  projector(pen) {
    const { ctx, color, random } = pen;
    beam(pen, [905, 70], [-160, 420], [120, 1120], 1);
    fill(ctx, around(ctx, 905, 70, 0, 130, [[0, "#ffffff"], [0.12, clear(tone(color, 0.92, 0.5), 0.9)], [1, clear(color, 0)]]), 700, 0, 300, 300);
    for (let i = 0; i < 90; i++) {
      const [along, side] = [random(), random() - 0.5];
      disc(ctx, 905 - along * 900, 70 + along * 690 + side * along * 720, 0.8 + random() * 2.4);
      ctx.fillStyle = clear(tone(color, 0.93, 0.4), 0.15 + random() * 0.4);
      ctx.fill();
    }
  },

  halo(pen) {
    const { ctx, color } = pen;
    all(pen, around(ctx, 500, 470, 235, 640, [[0, clear(tone(color, 0.85), 0.85)], [0.12, clear(color, 0.5)], [0.4, clear(color, 0.14)], [1, clear(color, 0)]]));
    all(pen, around(ctx, 610, 350, 20, 340, [[0, clear(tone(color, 0.95, 0.5), 0.75)], [1, clear(color, 0)]]));
    disc(ctx, 500, 470, 245);
    ctx.fillStyle = BLACK;
    ctx.fill();
    ctx.strokeStyle = clear(tone(color, 0.95, 0.4), 0.85);
    ctx.lineWidth = 2.5;
    ctx.stroke();
  },

  blinds(pen) {
    const { ctx, color } = pen;
    ctx.save();
    ctx.translate(500, 500);
    ctx.rotate(-0.24);
    for (let y = -760; y < 760; y += 62) {
      fill(ctx, down(ctx, y, y + 36, [[0, clear(color, 0)], [0.2, tone(color, 0.55)], [0.8, tone(color, 0.42)], [1, clear(color, 0)]]), -800, y, 1600, 36);
    }
    fill(ctx, "rgb(0 0 0 / 0.85)", 70, -800, 26, 1600);
    ctx.restore();
    all(pen, around(ctx, 620, 330, 60, 700, [[0, "rgb(0 0 0 / 0)"], [0.6, "rgb(0 0 0 / 0.72)"], [1, BLACK]]));
  },

  aurora(pen) {
    const { ctx, color } = pen;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const [x, y, r, turn, strength] of [[260, 200, 520, 0, 0.75], [760, 300, 480, 55, 0.6], [480, 60, 420, -45, 0.6], [900, 640, 380, 20, 0.35], [120, 640, 360, -25, 0.3]]) {
      const hue = tone(color, 0.56, 1.1, turn);
      all(pen, around(ctx, x, y, 0, r, [[0, clear(hue, strength)], [0.5, clear(hue, strength * 0.35)], [1, clear(hue, 0)]]));
    }
    ctx.restore();
    all(pen, down(ctx, 0, SIDE, [[0.35, "rgb(0 0 0 / 0)"], [1, "rgb(0 0 0 / 0.92)"]]));
  },

  horizon(pen) {
    const { ctx, color } = pen;
    const LINE = 640;
    fill(ctx, down(ctx, 0, LINE, [[0, BLACK], [0.45, tone(color, 0.12, 1, -40)], [1, tone(color, 0.42, 1, -20)]]), 0, 0, SIDE, LINE);
    ctx.save();
    disc(ctx, 500, 480, 215);
    ctx.clip();
    fill(ctx, down(ctx, 265, 695, [[0, tone(color, 0.9, 1, 30)], [0.7, tone(color, 0.62)]]), 280, 260, 440, 440);
    for (let i = 0; i < 7; i++) fill(ctx, tone(color, 0.24, 1, -30), 280, 470 + i * 27, 440, 3 + i * 2.6);
    ctx.restore();
    fill(ctx, BLACK, 0, LINE, SIDE, SIDE - LINE);
    ctx.strokeStyle = clear(tone(color, 0.7), 0.6);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 9; i++) {
      const y = LINE + 360 * (i / 9) ** 2.1;
      ctx.moveTo(0, y);
      ctx.lineTo(SIDE, y);
    }
    for (let i = -16; i <= 16; i++) {
      ctx.moveTo(500 + i * 32, LINE);
      ctx.lineTo(500 + i * 210, SIDE);
    }
    ctx.stroke();
    fill(ctx, down(ctx, LINE, SIDE, [[0, "rgb(0 0 0 / 0)"], [1, "rgb(0 0 0 / 0.75)"]]), 0, LINE, SIDE, SIDE - LINE);
  },

  bokeh(pen) {
    const { ctx, color, random } = pen;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 85; i++) {
      const depth = random();
      const r = 14 + depth * 66;
      const [x, y] = [random() * SIDE, SIDE * (0.22 + 0.7 * Math.sqrt(random()))];
      const hue = tone(color, 0.5 + random() * 0.3, 1.1, (random() - 0.5) * 90);
      disc(ctx, x, y, r);
      ctx.fillStyle = around(ctx, x, y, 0, r, [[0, clear(hue, 0.13)], [0.82, clear(hue, 0.2)], [0.94, clear(hue, 0.4)], [1, clear(hue, 0.05)]]);
      ctx.fill();
    }
    ctx.restore();
  },

  rain(pen) {
    const { ctx, color, random } = pen;
    all(pen, around(ctx, 250, 760, 0, 620, [[0, clear(color, 0.5)], [1, clear(color, 0)]]));
    all(pen, around(ctx, 840, 560, 0, 520, [[0, clear(tone(color, 0.55, 1.1, 140), 0.4)], [1, clear(color, 0)]]));
    for (let i = 0; i < 260; i++) {
      const [x, y, long] = [random() * 1100 - 50, random() * 1100 - 150, 30 + random() * 130];
      const hue = tone(color, 0.86, 0.7, random() < 0.35 ? 140 : 0);
      ctx.strokeStyle = down(ctx, y, y + long, [[0, clear(hue, 0)], [1, clear(hue, 0.1 + random() * 0.4)]]);
      ctx.lineWidth = 0.8 + random() * 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - long * 0.09, y + long);
      ctx.stroke();
    }
  },

  stars(pen) {
    const { ctx, color, random } = pen;
    ctx.save();
    ctx.translate(500, 420);
    ctx.rotate(-0.6);
    ctx.scale(1, 0.3);
    fill(ctx, around(ctx, 0, 0, 0, 680, [[0, clear(tone(color, 0.5), 0.42)], [0.5, clear(tone(color, 0.35, 1, 40), 0.18)], [1, clear(color, 0)]]), -800, -800, 1600, 1600);
    ctx.restore();
    for (let i = 0; i < 620; i++) {
      const bright = random() ** 6;
      const [x, y] = [random() * SIDE, random() * SIDE];
      disc(ctx, x, y, 0.5 + bright * 2.4);
      ctx.fillStyle = clear(tone(color, 0.94, 0.35), 0.25 + random() * 0.6);
      ctx.fill();
      if (bright > 0.75) fill(ctx, around(ctx, x, y, 0, 22, [[0, clear(tone(color, 0.9, 0.6), 0.45)], [1, clear(color, 0)]]), x - 22, y - 22, 44, 44);
    }
  },

  rays(pen) {
    const { ctx, color } = pen;
    const COUNT = 36;
    all(pen, tone(color, 0.2));
    ctx.fillStyle = tone(color, 0.36);
    for (let i = 0; i < COUNT; i += 2) {
      const [a, b] = [i, i + 1].map((n) => (n / COUNT) * Math.PI * 2);
      shape(ctx, [[500, 540], [500 + Math.cos(a) * 900, 540 + Math.sin(a) * 900], [500 + Math.cos(b) * 900, 540 + Math.sin(b) * 900]]);
      ctx.fill();
    }
    all(pen, around(ctx, 500, 540, 60, 700, [[0, clear(tone(color, 0.75), 0.4)], [0.3, "rgb(0 0 0 / 0)"], [1, "rgb(0 0 0 / 0.95)"]]));
  },

  deco(pen) {
    const { ctx, color } = pen;
    const R = 100;
    for (let row = 0; row * R * 0.5 <= SIDE + R; row++) {
      for (let x = row % 2 ? 0 : R; x <= SIDE + R; x += R * 2) {
        const y = row * R * 0.5;
        disc(ctx, x, y, R);
        ctx.fillStyle = BLACK;
        ctx.fill();
        for (const [share, strength] of [[1, 1], [0.8, 0.7], [0.6, 0.7], [0.4, 0.7], [0.2, 1]]) {
          disc(ctx, x, y, R * share);
          ctx.strokeStyle = clear(tone(color, 0.62), strength);
          ctx.lineWidth = share === 1 ? 4 : 2.2;
          ctx.stroke();
        }
      }
    }
    all(pen, around(ctx, 500, 440, 80, 740, [[0, "rgb(0 0 0 / 0.1)"], [1, "rgb(0 0 0 / 0.85)"]]));
  },

  rings(pen) {
    const { ctx, color, random } = pen;
    for (let r = 118; r < 720; r += 5) {
      disc(ctx, 500, 500, r);
      ctx.strokeStyle = clear(tone(color, 0.7), 0.25 + random() * 0.45);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    const sheen = ctx.createConicGradient(0.5, 500, 500);
    for (let i = 0; i <= 8; i++) sheen.addColorStop(i / 8, i % 4 === 2 ? "#ffffff" : "#2c2c2c");
    all(pen, sheen);
    ctx.restore();
    disc(ctx, 500, 500, 104);
    ctx.fillStyle = tone(color, 0.45);
    ctx.fill();
    disc(ctx, 500, 500, 9);
    ctx.fillStyle = BLACK;
    ctx.fill();
  },

  leader(pen) {
    const { ctx, color } = pen;
    const line = clear(tone(color, 0.8, 0.6), 0.5);
    all(pen, around(ctx, 500, 500, 0, 760, [[0, tone(color, 0.3, 0.5)], [1, tone(color, 0.08, 0.5)]]));
    ctx.beginPath();
    ctx.moveTo(500, 500);
    ctx.arc(500, 500, 900, -Math.PI / 2, Math.PI * 0.42);
    ctx.fillStyle = "rgb(0 0 0 / 0.5)";
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 500);
    ctx.lineTo(SIDE, 500);
    ctx.moveTo(500, 0);
    ctx.lineTo(500, SIDE);
    ctx.stroke();
    ctx.lineWidth = 7;
    for (const r of [225, 262]) {
      disc(ctx, 500, 500, r);
      ctx.stroke();
    }
  },

  waves(pen) {
    const { ctx, color, random } = pen;
    const [a, b, c] = [random() * 6, random() * 6, random() * 6];
    ctx.lineWidth = 2.8;
    for (let i = 0; i < 46; i++) {
      const base = i * 26 - 90;
      ctx.strokeStyle = clear(tone(color, 0.45 + 0.4 * Math.sin((i / 46) * Math.PI)), 0.75);
      ctx.beginPath();
      for (let x = -10; x <= SIDE + 10; x += 10) {
        const lift = Math.sin(x / 170 + a + i * 0.05) * 46 + Math.sin(x / 83 + b - i * 0.09) * 20 + Math.sin(x / 310 + c + i * 0.12) * 58;
        ctx.lineTo(x, base + lift);
      }
      ctx.stroke();
    }
    all(pen, around(ctx, 500, 500, 120, 760, [[0, "rgb(0 0 0 / 0.1)"], [1, "rgb(0 0 0 / 0.8)"]]));
  },

  dots(pen) {
    const { ctx, color } = pen;
    const GAP = 25;
    ctx.fillStyle = tone(color, 0.58);
    for (let row = 0; row * GAP <= SIDE + GAP; row++) {
      for (let x = row % 2 ? GAP / 2 : 0; x <= SIDE + GAP; x += GAP) {
        const y = row * GAP;
        const near = 1 - Math.hypot(x - 500, y - 1000) / 1050;
        if (near <= 0.05) continue;
        disc(ctx, x, y, near * GAP * 0.56);
        ctx.fill();
      }
    }
  },
};

const SMOOTH = new Set<BackgroundId>(["spotlight", "projector", "halo", "aurora", "horizon", "rain", "leader", "blinds"]);

export function drawBackground(id: BackgroundId, pen: Pen) {
  all(pen, BLACK);
  drawings[id](pen);
  if (SMOOTH.has(id)) grain(pen, 0.16, SIDE, SIDE);
}
