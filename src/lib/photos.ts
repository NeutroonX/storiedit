import { createStore, get, set } from "idb-keyval";

/**
 * Pictures from the device. Designs hold only a short `photo:` name, so saving
 * a design stays quick however large its pictures are.
 */
const PREFIX = "photo:";
const LONGEST = 2160;
const store = typeof indexedDB === "undefined" ? undefined : createStore("reelroom.photos", "photos");
const urls = new Map<string, Promise<string>>();

export const isPhoto = (src: string) => src.startsWith(PREFIX);

/** An address the page can load for a photo saved earlier. */
export function photoUrl(name: string): Promise<string> {
  let pending = urls.get(name);
  if (!pending) {
    pending = get<Blob>(name, store).then((blob) => {
      if (!blob) throw new Error("The artwork could not be loaded.");
      return URL.createObjectURL(blob);
    });
    pending.catch(() => urls.delete(name));
    urls.set(name, pending);
  }
  return pending;
}

export async function savePhoto(file: Blob): Promise<string> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!picture) throw new Error("That picture could not be opened.");
  const ratio = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * ratio);
  canvas.height = Math.round(picture.height * ratio);
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
  if (!blob) throw new Error("That picture could not be opened.");
  const name = `${PREFIX}${crypto.randomUUID()}`;
  await set(name, blob, store);
  return name;
}
