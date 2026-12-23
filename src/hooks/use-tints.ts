import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { readTints } from "@/lib/card/art";
import { buildPalette, NEUTRAL_TINT } from "@/lib/card/color";
import { useRoomLight } from "@/lib/store/room";

const NONE = [NEUTRAL_TINT];

/** Colours found in a picture, strongest first. */
export function useTints(src: string | null | undefined): string[] {
  const { data } = useQuery({ queryKey: ["tints", src], queryFn: () => readTints(src!), enabled: Boolean(src) });
  return data ?? NONE;
}

/** Lights the room with one film while the calling page is mounted. */
export function useRoom(tint: string | undefined, art: string | null | undefined) {
  useEffect(() => {
    if (!tint) return;
    const { style } = document.documentElement;
    style.setProperty("--film-tint", tint);
    style.setProperty("--on-film-tint", buildPalette(tint).onTint);
  }, [tint]);
  useEffect(() => {
    if (art) useRoomLight.setState({ art });
  }, [art]);
}
