"use client";

import { ArrowUpRight, ChevronDown, ChevronLeft } from "lucide-react";
import { useState } from "react";
import { TopBar } from "@/components/app/top-bar";
import { DropZone } from "@/components/drop-zone";
import { Steps } from "@/components/steps";
import { Button } from "@/components/ui/button";
import { useOpenDiary } from "@/hooks/use-open-diary";
import { t } from "@/lib/words";

/** Where Letterboxd lets members export everything they logged. */
const EXPORT = "https://letterboxd.com/settings/data/";

const STEPS = [
  { label: "Open your data page on Letterboxd", description: "Use the website, not the app. Sign in, then go to Settings, Import & Export." },
  { label: "Press Export your data", description: "It is free. A ZIP file lands in your downloads." },
  { label: "Bring the ZIP here", description: "It is read on this device and never uploaded." },
];

/** Where the file is hiding, by device. */
const WHERE = [
  { on: "iPhone and iPad", text: "In the Files app, under Downloads." },
  { on: "Android", text: "In Files or My Files, under Downloads." },
  { on: "Mac with Safari", text: "Safari may have unpacked it into a folder. Right-click that folder, press Compress and bring the new ZIP." },
];

const WHY = {
  first: ["Your {year}, wrapped", "Wrapped is made from your Letterboxd export, because only that has every film of your year."],
  another: ["Use another ZIP", "It takes the place of the one that is open. A newer export brings your newest films."],
  empty: ["No films in {year} yet", "This export has no films watched in {year}. A newer one might."],
} as const;

/** Asks for the export Wrapped is made from, and shows how to get it. `onBack` leads to the Wrapped that is already there. */
export function BringZip({ year, why, onBack, onOpened }: { year: number; why: keyof typeof WHY; onBack?: () => void; onOpened?: () => void }) {
  const [left, setLeft] = useState(false);
  const diary = useOpenDiary("/wrapped");
  const [heading, text] = WHY[why];
  return (
    <div className="flex min-h-dvh flex-col pb-10">
      <TopBar back />
      <main className="mx-auto grid w-full max-w-5xl flex-1 content-center gap-x-20 gap-y-8 px-5 py-6 sm:px-8 lg:grid-cols-2 lg:items-center">
        <div>
          <h1 className="display text-4xl sm:text-6xl">{t(heading, { year })}</h1>
          <p className="mt-4 max-w-md text-lg text-quiet">{t(text, { year })}</p>
          <h2 className="mt-9 mb-4 text-lg font-semibold">{t("How to get your ZIP")}</h2>
          <Steps orientation="vertical" current={left ? 1 : 0} steps={STEPS.map(({ label, description }) => ({ label: t(label), description: t(description) }))} />
          <Button asChild variant="glass" className="mt-6">
            <a href={EXPORT} target="_blank" rel="noreferrer" onClick={() => setLeft(true)}>{t("Open Letterboxd")}<ArrowUpRight aria-hidden /></a>
          </Button>
        </div>
        <div>
          <DropZone
            accept=".zip"
            multiple={false}
            title={t("Choose your Letterboxd ZIP")}
            hint={t("letterboxd-yourname.zip")}
            onUpload={async (file) => {
              await diary.mutateAsync(file);
              onOpened?.();
            }}
          />
          <details className="group mt-4 border-b pb-4">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg py-1 font-medium [&::-webkit-details-marker]:hidden">
              {t("Can't find the ZIP?")}<ChevronDown aria-hidden className="size-5 text-quiet transition-transform duration-300 group-open:rotate-180" />
            </summary>
            <dl className="mt-3 space-y-3 text-[15px] leading-snug">
              {WHERE.map((place) => (
                <div key={place.on}><dt className="font-medium">{t(place.on)}</dt><dd className="mt-0.5 text-quiet">{t(place.text)}</dd></div>
              ))}
            </dl>
          </details>
          {onBack && <Button variant="ghost" className="mt-4 w-full" onClick={onBack}><ChevronLeft aria-hidden />{t("Back to my Wrapped")}</Button>}
        </div>
      </main>
    </div>
  );
}
