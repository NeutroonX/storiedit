import { clear, tone } from "./made/pen";
import type { SeatsLayer } from "./types";

type Ctx = CanvasRenderingContext2D;

/** How much wider a seat of the last row is than one of the first, and how many of the first fit across. */
const DEPTH = 2.7;
const ACROSS = 13;
/** Shares of the room a seat has: its width and height, and how far the row behind it comes up over it. */
const [WIDE, HIGH, SHOWN] = [0.93, 1.1, 0.66];
/** Rows bend around the screen by this share of a seat. */
const BEND = 0.5;
/** Seconds in which the taken seat lights up. */
const TAKES = 0.5;

const ease = (t: number) => t * t * (3 - 2 * t);
const share = (time: number, from: number, takes: number) => ease(Math.min(1, Math.max(0, (time - from) / takes)));

/** The back of a seat, seen from behind. Its middle is at `x`. */
function back(ctx: Ctx, x: number, y: number, room: number) {
  const [w, h] = [room * WIDE, room * HIGH];
  const r = w * 0.27;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y + h);
  ctx.lineTo(x - w * 0.46, y + r);
  ctx.quadraticCurveTo(x - w * 0.455, y, x - w * 0.455 + r, y);
  ctx.lineTo(x + w * 0.455 - r, y);
  ctx.quadraticCurveTo(x + w * 0.455, y, x + w * 0.46, y + r);
  ctx.lineTo(x + w / 2, y + h);
}

/** Draws the rows from the screen to the back of the room, so that each stands in front of the one before it. */
export function drawSeats(ctx: Ctx, { box, rows, taken, color, light, lit }: SeatsLayer, time: number | null) {
  const glow = time === null ? 1 : share(time, lit.from, lit.takes);
  const here = time === null ? 1 : share(time, lit.taken, TAKES);
  const first = box.w / ACROSS;
  const rooms = Array.from({ length: rows }, (_, row) => first * DEPTH ** (row / (rows - 1)));
  // They fill the box to its foot, whatever its height.
  const scale = (box.h - first * BEND) / rooms.reduce((sum, room) => sum + room * SHOWN, 0);
  const middle = box.x + box.w / 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  let y = box.y + first * BEND;
  rooms.forEach((room, row) => {
    const near = row / (rows - 1);
    const many = Math.ceil(box.w / room / 2) + 1;
    for (let i = -many; i <= many; i++) {
      // Every other row is moved by half a seat, counted from the taken one.
      const x = middle + (i + ((row - taken) % 2 ? 0.5 : 0)) * room;
      const out = (x - middle) / (box.w / 2);
      const top = y - BEND * room * out * out * 0.6;
      const own = row === taken && i === 0;
      back(ctx, x, top, room);
      ctx.fillStyle = tone(color, 0.2 - near * 0.05, 0.3);
      ctx.fill();
      if (own) {
        ctx.fillStyle = clear(color, here);
        ctx.fill();
      }
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = room * 0.03;
      ctx.stroke();
      // The screen lights only the upper edge, and the far rows more than the near ones.
      const edge = ctx.createLinearGradient(0, top - 1, 0, top + room * 0.34);
      const alpha = own ? 0.3 + 0.7 * here : glow * (0.95 - near * 0.6) * (1 - 0.45 * out * out);
      edge.addColorStop(0, clear(own ? "#ffffff" : light, Math.max(0, alpha)));
      edge.addColorStop(1, clear(own ? "#ffffff" : light, 0));
      ctx.strokeStyle = edge;
      ctx.lineWidth = Math.max(2, room * 0.032);
      ctx.stroke();
    }
    y += room * SHOWN * scale;
  });
  // The last row goes over into the dark that the reader sits in.
  const dark = ctx.createLinearGradient(0, box.y + box.h * 0.6, 0, box.y + box.h);
  dark.addColorStop(0, "rgb(0 0 0 / 0)");
  dark.addColorStop(1, "#000000");
  ctx.fillStyle = dark;
  ctx.fillRect(box.x, box.y + box.h * 0.6, box.w, box.h * 0.4 + 1);
  ctx.restore();
}
