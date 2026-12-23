"use client";

import { useEffect } from "react";
import { Say } from "@/components/app/say";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-7xl flex-col items-start justify-center px-5 pb-(--nav-space) sm:px-8">
      <h1 className="display text-5xl sm:text-7xl"><Say text="The film snapped" /></h1>
      <p className="mt-5 mb-8 max-w-md text-lg text-quiet"><Say text="This page stopped working. Your diary and your card are still saved on this device." /></p>
      <Button size="lg" onClick={reset}><Say text="Try again" /></Button>
    </main>
  );
}
