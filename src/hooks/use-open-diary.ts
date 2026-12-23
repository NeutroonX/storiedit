import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { fetchDiary } from "@/lib/api";
import { readExport } from "@/lib/film/export-zip";
import { useLibrary } from "@/lib/store/library";
import { useSettings } from "@/lib/store/settings";
import { track } from "@/lib/telemetry/track";

/** Opens a diary from a username or from an export file, then shows it. */
export function useOpenDiary() {
  const router = useRouter();
  const open = useLibrary((state) => state.open);
  return useMutation({
    mutationFn: async (source: string | File) => {
      const library = typeof source === "string" ? await fetchDiary(source.trim().replace(/^@/, "")) : await readExport(source);
      if (!library.entries.length) throw new Error("This diary has no films in it yet.");
      return library;
    },
    onSuccess: (library) => {
      if (library.source === "feed" && library.username) track("diary", library.username.toLowerCase());
      else track("action", "Opened an export file");
      // A name chosen for one diary would be wrong on the cards of another.
      if (library.username !== useLibrary.getState().library?.username) useSettings.getState().setHandle(null);
      open(library);
      router.push("/");
    },
  });
}
