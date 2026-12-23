"use client";

import { useEffect } from "react";
import { MadeBy } from "@/components/app/made-by";
import { Button } from "@/components/ui/button";
import { report } from "@/lib/telemetry/track";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    report(error);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-7xl flex-col items-start justify-center px-5 pb-(--nav-space) sm:px-8">
      <h1 className="display text-5xl sm:text-7xl">The film snapped</h1>
      <p className="mt-5 mb-8 max-w-md text-lg text-quiet">This page stopped working. Your diary and your card are still saved on this device.</p>
      <Button size="lg" onClick={reset}>Try again</Button>
      <MadeBy className="mt-10 text-sm text-quiet" />
    </main>
  );
}
