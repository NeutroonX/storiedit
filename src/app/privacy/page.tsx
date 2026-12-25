import type { Metadata } from "next";
import Link from "next/link";
import { MadeBy } from "@/components/app/made-by";

export const metadata: Metadata = { title: "Privacy", description: "What Storied IT keeps, why, and for how long.", alternates: { canonical: "/privacy" } };

const PARTS: { title: string; body: string[] }[] = [
  {
    title: "What stays on your device",
    body: ["Your diary, export file, photos, card designs and TMDB key are kept in your browser. Your export file and photos are never uploaded, and your key goes only to TMDB."],
  },
  {
    title: "When you ask for an invite",
    body: ["We keep your email address, when your code was sent and used, and the IP address, city and device you asked from. We use it to send your code, and to write to you if you run into a bug we are fixing. We never sell or share it."],
  },
  {
    title: "When you use the site",
    body: [
      "To fix bugs and see what is useful, we keep: your browser, system, device model when it is offered, screen size, language, time zone and connection type; your IP address and the country, region and city it points to; the site you came from; the pages you open, the layouts and looks you choose, what you export and whether you open the maker’s Letterboxd page; the Letterboxd usernames you open; how fast pages load; and any errors.",
      "Visits are joined to the invite you came in with, so they are not anonymous. We do not record your screen, your reviews or what you type, apart from messages you send us, and we do not follow you to other sites.",
    ],
  },
  {
    title: "When you report a bug or request a feature",
    body: ["We keep what you write, the page you wrote it on, your browser and device, and the invite you came in with. We use it to fix or build what you ask for, and to write back to you."],
  },
  {
    title: "How long we keep it",
    body: ["IP addresses are erased after 7 days, and everything else about a visit after 90 days. Messages stay until we delete them. Your email stays on the list until you ask us to remove it."],
  },
  {
    title: "Who handles it",
    body: ["Vercel runs the site, Supabase holds the database, and Gmail sends the invites. Only the maker of Storied IT can see what is collected."],
  },
  {
    title: "Your choices",
    body: [
      "Cookies: there is one, and it only remembers that your browser has been let in.",
      "Global Privacy Control asks sites not to sell or share your data. We do neither, for anyone, so it does not change what is listed here.",
      "To see or delete what we hold about you, reply to your invite email.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-(--nav-space) sm:px-8">
      <Link href="/" className="display rounded-lg text-xl [word-spacing:0.12em]">Storied IT</Link>
      <h1 className="display mt-14 text-5xl sm:text-6xl">What we keep, and why</h1>
      {PARTS.map(({ title, body }) => (
        <section key={title} className="mt-10">
          <h2 className="text-xl font-semibold">{title}</h2>
          {body.map((text) => <p key={text} className="mt-3 leading-relaxed text-quiet">{text}</p>)}
        </section>
      ))}
      <p className="mt-10 text-sm text-quiet">Last changed on 25 December 2026.</p>
      <MadeBy className="mt-4 text-sm text-quiet" />
    </main>
  );
}
