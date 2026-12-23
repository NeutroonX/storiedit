import { useLibrary } from "@/lib/store/library";
import { useSettings } from "@/lib/store/settings";

/** The name signed on cards: the diary's username, unless another was chosen. */
export function useHandle(): string | null {
  const username = useLibrary((state) => state.library?.username);
  const chosen = useSettings((state) => state.handle);
  return (chosen ?? username)?.trim() || null;
}
