"use client";

import { useT } from "@/hooks/use-t";
import type { Message } from "@/lib/i18n";
import { DiaryForm } from "./diary-form";
import { TopBar } from "./top-bar";

/** What a page shows before any diary is open. */
export function NoDiary({ title, text }: { title: Message; text: Message }) {
  const t = useT();
  return (
    <div className="flex min-h-dvh flex-col pb-(--nav-space)">
      <TopBar />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-5 sm:px-8">
        <h1 className="display text-5xl sm:text-7xl">{t(title)}</h1>
        <p className="mt-4 mb-8 max-w-md text-lg text-quiet">{t(text)}</p>
        <DiaryForm />
      </main>
    </div>
  );
}
