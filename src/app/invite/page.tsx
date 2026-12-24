import type { Metadata } from "next";
import { Landing } from "@/components/home/landing";
import { getShowcase } from "@/lib/server/showcase";
import { siteAddress } from "@/lib/site";

const title = "Letterboxd story cards and year in review | Storied IT";
const description = "Turn your Letterboxd diary into story cards, short videos and a recap of your year in film. 27 poster styles to edit in your browser. Ask for an invite.";

/** The page search engines and link previews show, since every address leads here without an invite. */
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/invite" },
  openGraph: { type: "website", siteName: "Storied IT", url: "/invite", title, description },
  twitter: { card: "summary_large_image", title, description },
};

/** Tells search engines what to call the site above a result. */
const SITE = JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: "Storied IT", url: `${siteAddress()}/` }).replace(/</g, "\\u003c");

export default async function InvitePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: SITE }} />
      <Landing films={await getShowcase()} locked />
    </>
  );
}
