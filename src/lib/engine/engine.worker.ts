/// <reference lib="webworker" />
import { isNeutral, toSettings, type Grade } from "./grade";

export type Job =
  | { id: number; kind: "develop"; src: string; longest: number; grade: Grade }
  | { id: number; kind: "tints"; src: string };
export type Answer = { id: number; bitmap?: ImageBitmap; tints?: string[]; error?: string };

interface Engine {
  memory: WebAssembly.Memory;
  alloc(len: number): number;
  dealloc(ptr: number, len: number): void;
  grade(pixels: number, width: number, height: number, settings: number): void;
  palette(pixels: number, len: number, out: number, limit: number): number;
}

const scope = self as unknown as DedicatedWorkerGlobalScope;

/** Pauses before a download is tried again, in milliseconds. */
const RETRIES = [400, 1500];
const TIME_LIMIT = 12_000;

/** Downloads a file, trying again after a dropped connection or a server that is having trouble. */
async function download(src: string | URL): Promise<Response> {
  for (let tries = 0; ; tries++) {
    const response = await fetch(src, { signal: AbortSignal.timeout(TIME_LIMIT) }).catch(() => null);
    if (response?.ok) return response;
    // A 4xx will not change on a second try.
    if (tries === RETRIES.length || (response && response.status < 500)) throw new Error("The artwork could not be loaded.");
    await new Promise((resolve) => setTimeout(resolve, RETRIES[tries]));
  }
}

let engine: Promise<Engine> | undefined;
function ready(): Promise<Engine> {
  engine ??= (async () => {
    const response = await download(new URL("./engine.wasm", import.meta.url));
    const { instance } = await WebAssembly.instantiate(await response.arrayBuffer());
    return instance.exports as unknown as Engine;
  })();
  // One failed start must not leave every later picture without an engine.
  engine.catch(() => {
    engine = undefined;
  });
  return engine;
}

async function draw(src: string, longest: number): Promise<OffscreenCanvas> {
  const picture = await createImageBitmap(await (await download(src)).blob());
  const ratio = Math.min(1, longest / Math.max(picture.width, picture.height));
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(picture.width * ratio)), Math.max(1, Math.round(picture.height * ratio)));
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas;
}

/** Pixels of the pictures in use, so that moving a slider neither downloads nor decodes again. */
const decoded = new Map<string, Promise<ImageData>>();
const MAX_DECODED = 6;

function pixelsOf(src: string, longest: number): Promise<ImageData> {
  const key = `${longest}|${src}`;
  const pending = decoded.get(key) ?? draw(src, longest).then((canvas) => canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height));
  pending.catch(() => decoded.delete(key));
  decoded.delete(key);
  decoded.set(key, pending);
  if (decoded.size > MAX_DECODED) decoded.delete(decoded.keys().next().value!);
  return pending;
}

async function develop(src: string, longest: number, grade: Grade): Promise<ImageBitmap> {
  if (isNeutral(grade)) return (await draw(src, longest)).transferToImageBitmap();
  const [engine, { data, width, height }] = await Promise.all([ready(), pixelsOf(src, longest)]);
  const settings = toSettings(grade, Math.max(width, height));
  const pixels = engine.alloc(data.length);
  // Floats must start on a multiple of four.
  const room = settings.byteLength + 3;
  const knobs = engine.alloc(room);
  const aligned = (knobs + 3) & ~3;
  try {
    // Views are made after both allocations: memory that grows leaves older views empty.
    new Uint8Array(engine.memory.buffer).set(data, pixels);
    new Float32Array(engine.memory.buffer, aligned, settings.length).set(settings);
    engine.grade(pixels, width, height, aligned);
    const result = new Uint8ClampedArray(engine.memory.buffer as ArrayBuffer, pixels, data.length).slice();
    return await createImageBitmap(new ImageData(result, width, height));
  } finally {
    engine.dealloc(pixels, data.length);
    engine.dealloc(knobs, room);
  }
}

async function tints(src: string): Promise<string[]> {
  const LIMIT = 5;
  const [engine, { data }] = await Promise.all([ready(), pixelsOf(src, 96)]);
  const pixels = engine.alloc(data.length);
  const out = engine.alloc(LIMIT * 3);
  try {
    new Uint8Array(engine.memory.buffer).set(data, pixels);
    const found = engine.palette(pixels, data.length, out, LIMIT);
    const rgb = new Uint8Array(engine.memory.buffer, out, found * 3);
    return Array.from({ length: found }, (_, i) => `#${[...rgb.subarray(i * 3, i * 3 + 3)].map((v) => v.toString(16).padStart(2, "0")).join("")}`);
  } finally {
    engine.dealloc(pixels, data.length);
    engine.dealloc(out, LIMIT * 3);
  }
}

// Started now, so the first picture need not wait for it.
ready().catch(() => undefined);

scope.onmessage = async ({ data: job }: MessageEvent<Job>) => {
  try {
    if (job.kind === "tints") {
      scope.postMessage({ id: job.id, tints: await tints(job.src) } satisfies Answer);
    } else {
      const bitmap = await develop(job.src, job.longest, job.grade);
      scope.postMessage({ id: job.id, bitmap } satisfies Answer, [bitmap]);
    }
  } catch (error) {
    scope.postMessage({ id: job.id, error: error instanceof Error ? error.message : "The artwork could not be loaded." } satisfies Answer);
  }
};
