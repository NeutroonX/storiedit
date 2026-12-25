import { DURATION, paint, type Scene } from "./paint";

const FPS = 30;

function canvasFor({ stage }: Scene) {
  const canvas = document.createElement("canvas");
  canvas.width = stage.w;
  canvas.height = stage.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  return { canvas, ctx };
}

export async function renderPng(scene: Scene): Promise<Blob> {
  const { canvas, ctx } = canvasFor(scene);
  paint(ctx, scene);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The image could not be saved."))), "image/png");
  });
}

export const canRecord = () => typeof VideoEncoder !== "undefined";

/** A scene that is composed when its turn comes, so that a long film never holds all its pictures at once. */
interface Later {
  seconds: number;
  compose: () => Promise<Scene>;
}
const composed = (scene: Scene | Later) => ("compose" in scene ? scene.compose() : scene);

/** Scenes play one after another, so a recap becomes a single film. */
export async function renderMp4(scenes: (Scene | Later)[], onProgress: (done: number) => void, signal: AbortSignal): Promise<Blob> {
  const { BufferTarget, CanvasSource, getFirstEncodableVideoCodec, Mp4OutputFormat, Output, QUALITY_HIGH } = await import("mediabunny");
  let scene = await composed(scenes[0]);
  const { canvas, ctx } = canvasFor(scene);
  const codec = await getFirstEncodableVideoCodec(["avc", "hevc", "av1", "vp9"], { width: canvas.width, height: canvas.height, frameRate: FPS });
  if (!codec) throw new Error("This browser cannot record video. Save a PNG instead.");

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const source = new CanvasSource(canvas, { codec, quality: QUALITY_HIGH });
  output.addVideoTrack(source, { frameRate: FPS });
  await output.start();

  const lengths = scenes.map(({ seconds = DURATION }) => Math.round(seconds * FPS));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let frame = 0;
  try {
    for (const [n, length] of lengths.entries()) {
      if (n) scene = await composed(scenes[n]);
      for (let i = 0; i < length; i++, frame++) {
        signal.throwIfAborted();
        paint(ctx, scene, i / FPS);
        await source.add(frame / FPS, 1 / FPS);
        if (frame % 5 === 0) onProgress(frame / total);
      }
    }
    await output.finalize();
  } catch (error) {
    await output.cancel();
    throw error;
  }
  return new Blob([target.buffer!], { type: "video/mp4" });
}

export function download(blob: Blob, name: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** Files as one ZIP. Pictures and films are compressed already, so it only stores them. */
export async function zipped(files: File[], name: string): Promise<File> {
  const { zip } = await import("fflate");
  const entries = await Promise.all(files.map(async (file) => [file.name, new Uint8Array(await file.arrayBuffer())] as const));
  const bytes = await new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) =>
    zip(Object.fromEntries(entries), { level: 0 }, (error, data) => (error ? reject(error) : resolve(data as Uint8Array<ArrayBuffer>))),
  );
  return new File([bytes], name, { type: "application/zip" });
}

/** Opens the system share sheet with the files, or saves them where there is none. */
export async function shareOrSave(files: File[]): Promise<"shared" | "saved" | "dismissed"> {
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "dismissed";
    }
  }
  files.forEach((file) => download(file, file.name));
  return "saved";
}
