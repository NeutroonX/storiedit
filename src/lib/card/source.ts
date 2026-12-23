import { isPhoto, photoUrl } from "@/lib/photos";
import { isMade } from "./made/name";

/** Sizes the image route offers, by longest side. */
export const SIZES = [96, 240, 480, 960, 1440, 2160] as const;
export const sizeFor = (longest: number) => SIZES.find((size) => size >= longest) ?? SIZES[SIZES.length - 1];

/** Remote art goes through the image route, which shrinks it to what the place needs. */
export const proxied = (url: string, longest: number, soft = false) => `/api/img?s=${sizeFor(longest)}${soft ? "&soft=1" : ""}&u=${encodeURIComponent(url)}`;

/** Where a found picture or a photo from the device can be loaded. */
export const foundAddress = async (src: string, longest: number) => (isPhoto(src) ? photoUrl(src) : new URL(proxied(src, longest), location.origin).href);

/** Pictures that exist only in this browser, so their address has to be waited for. */
export const isLocal = (src: string) => isPhoto(src) || isMade(src);

/** Where any artwork can be loaded. What the app draws itself is drawn now, by code fetched for the purpose. */
export async function addressOf(src: string, longest: number, { urgent = false } = {}): Promise<string> {
  if (!isMade(src)) return foundAddress(src, longest);
  const { madeAddress } = await import("./made/draw");
  return madeAddress(src, sizeFor(longest), urgent);
}
