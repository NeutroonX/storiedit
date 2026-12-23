import Link from "next/link";
import { t } from "@/lib/words";
import { MadeBy } from "./made-by";

/** Who made the site and whose artwork it shows, at the foot of every page. */
export function Footer() {
  return (
    <footer className="mx-auto mt-20 w-full max-w-7xl px-5 text-sm text-quiet sm:px-8">
      <MadeBy className="mb-3 text-base" />
      <p className="max-w-2xl">{t("Storied IT is independent and not affiliated with Letterboxd. Film artwork belongs to its owners. This product uses the TMDB API but is not endorsed or certified by TMDB.")}</p>
      <p className="mt-3"><Link href="/privacy" className="rounded-sm underline decoration-line underline-offset-4 hover:text-foreground">{t("Privacy")}</Link></p>
    </footer>
  );
}
