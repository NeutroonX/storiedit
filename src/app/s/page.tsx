import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SharedCardView } from "@/components/shared/shared-card";
import { MadeBy } from "@/components/app/made-by";
import { Button } from "@/components/ui/button";
import { decodeCard } from "@/lib/card/share-link";

type Props = PageProps<"/s">;

const codeOf = async ({ searchParams }: Props) => {
  const { c } = await searchParams;
  return typeof c === "string" ? c : "";
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const code = await codeOf(props);
  const card = decodeCard(code);
  if (!card) return { title: "Card not found", robots: { index: false } };
  const title = card.handle ? `${card.title}, by @${card.handle}` : card.title;
  const image = { url: `/api/og?c=${code}`, width: 1200, height: 630, alt: title };
  return {
    title,
    robots: { index: false },
    openGraph: { title, images: [image] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default function SharedPage(props: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-7xl flex-col items-center justify-center gap-7 px-5 py-8">
      <Suspense fallback={<div aria-busy className="aspect-9/16 h-[76dvh] rounded-3xl bg-surface" />}>
        <Card {...props} />
      </Suspense>
      <MadeBy className="text-sm text-quiet" />
      <Link href="/privacy" className="text-sm text-quiet underline decoration-line underline-offset-4 hover:text-foreground">Privacy</Link>
    </main>
  );
}

async function Card(props: Props) {
  const card = decodeCard(await codeOf(props));
  return (
    <>
      {card ? (
        <SharedCardView card={card} />
      ) : (
        <div className="text-center">
          <h1 className="display text-5xl">This link is broken</h1>
          <p className="mt-4 text-quiet">Part of it may have been cut off. Ask for it again.</p>
        </div>
      )}
      <Button asChild size="lg">
        <Link href="/">Make your own</Link>
      </Button>
    </>
  );
}
