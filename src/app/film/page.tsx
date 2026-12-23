import type { Metadata } from "next";
import { Suspense } from "react";
import { Film } from "@/components/film/film";

export const metadata: Metadata = { title: "Film" };

export default function FilmPage() {
  return (
    <Suspense>
      <Film />
    </Suspense>
  );
}
