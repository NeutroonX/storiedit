import type { Answer, Job } from "./engine.worker";
import type { Grade } from "./grade";

type Waiting = { resolve: (answer: Answer) => void; reject: (error: Error) => void };
type Ask = Job extends infer J ? (J extends Job ? Omit<J, "id"> : never) : never;

let worker: Worker | undefined;
let lastId = 0;
const waiting = new Map<number, Waiting>();

function ask(job: Ask): Promise<Answer> {
  if (!worker) {
    worker = new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const asked = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.error) asked?.reject(new Error(data.error));
      else asked?.resolve(data);
    };
    worker.onerror = () => {
      for (const { reject } of waiting.values()) reject(new Error("The artwork could not be loaded."));
      waiting.clear();
      worker?.terminate();
      worker = undefined;
    };
  }
  const id = ++lastId;
  worker.postMessage({ ...job, id });
  return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }));
}

/** Finished pictures, most recently used last. Dropped ones are not closed: a card on screen may still hold them. */
const developed = new Map<string, { picture: Promise<ImageBitmap>; bytes: number }>();
const ROOM = 160 * 1024 * 1024;

function makeRoom() {
  let held = 0;
  for (const { bytes } of developed.values()) held += bytes;
  for (const [key, { bytes }] of developed) {
    if (held <= ROOM) return;
    developed.delete(key);
    held -= bytes;
  }
}

/** Runs a picture through the engine, away from the page's own thread. */
export function develop(src: string, longest: number, grade: Grade): Promise<ImageBitmap> {
  const key = JSON.stringify([src, longest, Object.values(grade)]);
  const known = developed.get(key);
  if (known) {
    developed.delete(key);
    developed.set(key, known);
    return known.picture;
  }
  const entry = { picture: ask({ kind: "develop", src, longest, grade }).then((answer) => answer.bitmap!), bytes: 0 };
  developed.set(key, entry);
  entry.picture.then(
    (bitmap) => {
      entry.bytes = bitmap.width * bitmap.height * 4;
      makeRoom();
    },
    () => developed.delete(key),
  );
  return entry.picture;
}

export const findTints = (src: string) => ask({ kind: "tints", src }).then((answer) => answer.tints!);
