import { figurePath } from "./figures";
import type { LeaderLayer } from "./types";

const FULL = Math.PI * 2;

/** One frame of the countdown. The hand starts at the top and sweeps clockwise, darkening what it has passed. */
export function drawLeader(ctx: CanvasRenderingContext2D, { box, from, each, color }: LeaderLayer, time: number): void {
  const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2];
  const step = Math.min(from - 1, Math.floor(time / each));
  const swept = Math.min(1, time / each - step);
  const radius = Math.min(box.w, box.h) * 0.4;
  const reach = Math.hypot(box.w, box.h);

  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();

  ctx.fillStyle = color;
  ctx.globalAlpha *= 0.16;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, reach, -FULL / 4, -FULL / 4 + FULL * swept);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha /= 0.16;

  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(box.x, cy);
  ctx.lineTo(box.x + box.w, cy);
  ctx.moveTo(cx, box.y);
  ctx.lineTo(cx, box.y + box.h);
  ctx.stroke();
  for (const [share, width] of [[1, 9], [0.88, 9]]) {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * share, 0, FULL);
    ctx.stroke();
  }
  const angle = -FULL / 4 + FULL * swept;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach);
  ctx.stroke();

  const size = radius * 0.86;
  const [tall, weight] = [1.2, size * 0.125];
  ctx.translate(cx - size * 0.3, cy - (size * tall) / 2);
  ctx.lineCap = ctx.lineJoin = "round";
  // A dark edge keeps the number clear of the cross behind it.
  for (const [ink, width] of [["#000000", weight * 2.6], [color, weight]] as const) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.stroke(figurePath(String(from - step), size, tall));
  }
  ctx.restore();
}
