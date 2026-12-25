import { useMemo } from "react";
import type { Who } from "@/lib/card/templates/wrapped";
import { useLibrary } from "@/lib/store/library";
import { useSettings } from "@/lib/store/settings";
import { useHandle } from "./use-handle";

/** Whose year it is, as they asked to be named. Without the one, the other stands in. */
export function useWho(): Who {
  const found = useLibrary((state) => state.library?.name);
  const { signs, name: chosen } = useSettings();
  const username = useHandle();
  const name = (chosen ?? found)?.trim() || null;
  return useMemo(() => ({
    name: signs === "username" && username ? null : name,
    username: signs === "name" && name ? null : username,
  }), [signs, name, username]);
}
