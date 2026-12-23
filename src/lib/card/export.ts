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

/** Scenes play one after another, so a recap becomes a single film. */
export async function renderMp4(scenes: Scene[], onProgress: (done: number) => void, signal: AbortSignal): Promise<Blob> {
  const { BufferTarget, CanvasSource, getFirstEncodableVideoCodec, Mp4OutputFormat, Output, QUALITY_HIGH } = await import("mediabunny");
  const { canvas, ctx } = canvasFor(scenes[0]);
  const codec = await getFirstEncodableVideoCodec(["avc", "hevc", "av1", "vp9"], { width: canvas.width, height: canvas.height, frameRate: FPS });
  if (!codec) throw new Error("This browser cannot record video. Save a PNG instead.");

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const source = new CanvasSource(canvas, { codec, quality: QUALITY_HIGH });
  output.addVideoTrack(source, { frameRate: FPS });
  await output.start();

  const perScene = DURATION * FPS;
  const total = perScene * scenes.length;
  try {
    for (let frame = 0; frame < total; frame++) {
      signal.throwIfAborted();
      paint(ctx, scenes[Math.floor(frame / perScene)], (frame % perScene) / FPS);
      await source.add(frame / FPS, 1 / FPS);
      if (frame % 5 === 0) onProgress(frame / total);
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
