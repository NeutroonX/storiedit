import { develop } from "@/lib/engine/client";
import { NEUTRAL } from "@/lib/engine/grade";
import { foundAddress, sizeFor } from "../source";
import { loadFaces } from "../typesetter";
import { drawBackground, SIDE } from "./backgrounds";
import { drawCover, TALL, voicesOf, WIDE } from "./covers";
import { BACKGROUNDS, readMade, type BackgroundId, type CoverId, type Made } from "./name";
import { randomFrom } from "./pen";

const isBackground = (id: Made["style"]): id is BackgroundId => Object.hasOwn(BACKGROUNDS, id);

async function paint({ style, color, title, credit, picture }: Made, longest: number): Promise<Blob> {
  const ground = isBackground(style);
  const [w, h] = ground ? [SIDE, SIDE] : [WIDE, TALL];
  const ratio = longest / h;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * ratio);
  canvas.height = longest;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(ratio, ratio);
  ctx.imageSmoothingQuality = "high";
  const pen = { ctx, color, random: randomFrom(style + title) };
  if (ground) {
    drawBackground(style, pen);
  } else {
    await loadFaces(voicesOf(style as CoverId));
    await drawCover(style as CoverId, {
      ...pen, title, credit,
      // A cover without its picture is still a cover, so a failed download is not an error.
      picture: async (look) => (picture ? develop(await foundAddress(picture, longest), sizeFor(longest), { ...NEUTRAL, ...look }).catch(() => null) : null),
    });
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.94));
  if (!blob) throw new Error("The artwork could not be loaded.");
  return blob;
}

/** Addresses of finished drawings, most recently used last. */
const drawn = new Map<string, Promise<string>>();
const MOST = 150;

interface Job {
  key: string;
  run: () => Promise<void>;
}
/** Drawn one at a time with a breath between, so a page of small ones never holds up a tap. */
const queue: Job[] = [];
let busy = false;

async function work() {
  if (busy) return;
  busy = true;
  for (let job = queue.shift(); job; job = queue.shift()) {
    await new Promise((resolve) => setTimeout(resolve));
    await job.run();
  }
  busy = false;
}

/** An address the page can load for artwork named by `nameMade`. What a card is waiting for is `urgent`. */
export function madeAddress(name: string, longest: number, urgent: boolean): Promise<string> {
  const key = `${longest}|${name}`;
  let pending = drawn.get(key);
  if (pending && urgent) {
    const at = queue.findIndex((job) => job.key === key);
    if (at > 0) queue.unshift(...queue.splice(at, 1));
  }
  if (!pending) {
    const made = readMade(name);
    if (!made) return Promise.reject(new Error("The artwork could not be loaded."));
    pending = new Promise((resolve, reject) => {
      const run = () => paint(made, longest).then((blob) => resolve(URL.createObjectURL(blob)), (error) => {
        drawn.delete(key);
        reject(error);
      });
      queue[urgent ? "unshift" : "push"]({ key, run });
    });
    void work();
  }
  drawn.delete(key);
  drawn.set(key, pending);
  if (drawn.size > MOST) {
    const [oldest, address] = drawn.entries().next().value!;
    drawn.delete(oldest);
    void address.then(URL.revokeObjectURL, () => undefined);
  }
  return pending;
}
