"use client";

import { proxied } from "@/lib/card/source";
import { foundPicture } from "@/lib/card/made/name";
import { isPhoto } from "@/lib/photos";
import { useRoomLight } from "@/lib/store/room";

/** The film in view, blurred, as the light in the room. */
export function Ambient() {
  const art = foundPicture(useRoomLight((state) => state.art));
  return (
    <div aria-hidden className="room-light">
      {/* eslint-disable-next-line @next/next/no-img-element -- already resized and blurred by the image route */}
      {art && !isPhoto(art) && <img key={art} src={proxied(art, 96, true)} alt="" />}
    </div>
  );
}
