import type { Metadata, Viewport } from "next";
import { Antonio, Cinzel, Courier_Prime, Inter, Libre_Caslon_Condensed, Limelight, Mr_Dafoe, Unbounded } from "next/font/google";
import { Ambient } from "@/components/app/ambient";
import { NavBar } from "@/components/app/nav-bar";
import { Providers } from "@/components/app/providers";
import { MAKER } from "@/lib/maker";
import "./globals.css";

// None are preloaded. Apple devices use their own face, and a card asks for its lettering when it is drawn.
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"], preload: false });
const antonio = Antonio({ variable: "--font-antonio", subsets: ["latin", "latin-ext"], preload: false });
// Next has no measurements for this one, and warns on every build when asked to imitate it.
const caslon = Libre_Caslon_Condensed({ variable: "--font-caslon", subsets: ["latin", "latin-ext"], preload: false, adjustFontFallback: false });
const cinzel = Cinzel({ variable: "--font-cinzel", subsets: ["latin", "latin-ext"], preload: false });
const limelight = Limelight({ variable: "--font-limelight", weight: "400", subsets: ["latin", "latin-ext"], preload: false });
const dafoe = Mr_Dafoe({ variable: "--font-dafoe", weight: "400", subsets: ["latin", "latin-ext"], preload: false });
const unbounded = Unbounded({ variable: "--font-unbounded", subsets: ["latin", "latin-ext"], preload: false });
const courier = Courier_Prime({ variable: "--font-courier", weight: ["400", "700"], subsets: ["latin", "latin-ext"], preload: false });
const faces = [inter, antonio, caslon, cinzel, limelight, dafoe, unbounded, courier].map((face) => face.variable).join(" ");

/** The address set by hand, else the one Vercel gives the site. Link previews need it in full. */
function siteAddress(): string {
  const { NEXT_PUBLIC_SITE_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  return NEXT_PUBLIC_SITE_URL || (VERCEL_PROJECT_PRODUCTION_URL ? `https://${VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: new URL(siteAddress()),
  title: { default: "Storied IT", template: "%s | Storied IT" },
  description: "Turn your Letterboxd diary into story cards, short videos and a year in film.",
  applicationName: "Storied IT",
  authors: [{ name: MAKER.name, url: MAKER.url }],
  creator: MAKER.name,
  appleWebApp: { capable: true, title: "Storied IT", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  viewportFit: "cover",
};

/** Runs before the first paint, so neither the theme nor the welcome page flashes. */
const BEFORE_PAINT = `try{var d=document.documentElement,s=JSON.parse(localStorage.getItem("reelroom.settings")||"{}");if(s.version===1&&s.state.theme)d.dataset.theme=s.state.theme;if(localStorage.getItem("reelroom.open"))d.dataset.returning=""}catch{}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={faces} suppressHydrationWarning>
      <body className="min-h-dvh">
        <script dangerouslySetInnerHTML={{ __html: BEFORE_PAINT }} />
        <Providers>
          <Ambient />
          {children}
          <NavBar />
        </Providers>
      </body>
    </html>
  );
}
