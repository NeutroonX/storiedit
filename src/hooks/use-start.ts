import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { useStudio, type Design, type Subject } from "@/lib/store/studio";

/** Opens a film or a set in the studio, optionally with a layout or picture already chosen. */
export function useStart() {
  const router = useRouter();
  const start = useStudio((state) => state.start);
  return useCallback(
    (subject: Subject, design?: Partial<Pick<Design, "template" | "poster" | "still" | "ground">>) => {
      start(subject, design);
      router.push("/studio");
    },
    [router, start],
  );
}
