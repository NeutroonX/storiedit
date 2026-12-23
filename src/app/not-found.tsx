import Link from "next/link";
import { Say } from "@/components/app/say";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-7xl flex-col items-start justify-center px-5 pb-(--nav-space) sm:px-8">
      <h1 className="display text-5xl sm:text-7xl"><Say text="Wrong screen" /></h1>
      <p className="mt-5 mb-8 text-lg text-quiet"><Say text="There is no page at this address." /></p>
      <Button asChild size="lg"><Link href="/"><Say text="Back to the start" /></Link></Button>
    </main>
  );
}
