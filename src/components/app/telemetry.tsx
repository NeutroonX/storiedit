"use client";

import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";
import { useLibrary } from "@/lib/store/library";
import { useStudio } from "@/lib/store/studio";
import { flush, report, track } from "@/lib/telemetry/track";

const reportSpeed = ({ name, value }: { name: string; value: number }) => track("speed", name, { value: Math.round(value * 1000) / 1000 });

/** Draws nothing. What is collected, and why, is written on the privacy page. */
export function Telemetry() {
  const pathname = usePathname();
  useEffect(() => track("page", pathname), [pathname]);
  useReportWebVitals(reportSpeed);

  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      // Browsers fire this one as a matter of course.
      if (!event.message.startsWith("ResizeObserver")) report(event.error ?? event.message);
    };
    const onRejection = (event: PromiseRejectionEvent) => report(event.reason);
    const onHide = () => document.visibilityState === "hidden" && flush(true);
    addEventListener("error", onError);
    addEventListener("unhandledrejection", onRejection);
    document.addEventListener("visibilitychange", onHide);
    // Changes made to the card on screen. Moving on to another card resets these, which nobody chose.
    const stop = useStudio.subscribe(({ design, subject }, before) => {
      if (subject !== before.subject) return;
      if (design.template !== before.design.template) track("action", `Layout ${design.template}`);
      if (design.look !== before.design.look) track("action", `Look ${design.look}`);
      if (design.format !== before.design.format) track("action", `Shape ${design.format}`);
      if (design.voice !== before.design.voice) track("action", `Lettering ${design.voice}`);
    });
    // Whose diary is open: one just typed in, or one kept from an earlier visit.
    let diary = "";
    const noteDiary = () => {
      const { library } = useLibrary.getState();
      if (library?.source !== "feed" || library.username.toLowerCase() === diary) return;
      diary = library.username.toLowerCase();
      track("diary", diary);
    };
    noteDiary();
    const stopDiary = useLibrary.subscribe(noteDiary);
    return () => {
      removeEventListener("error", onError);
      removeEventListener("unhandledrejection", onRejection);
      document.removeEventListener("visibilitychange", onHide);
      stop();
      stopDiary();
    };
  }, []);

  return null;
}
