import type { Metadata } from "next";
import { Suspense } from "react";
import { Diary } from "@/components/diary/diary";

export const metadata: Metadata = { title: "Diary" };

export default function DiaryPage() {
  return (
    <Suspense>
      <Diary />
    </Suspense>
  );
}
