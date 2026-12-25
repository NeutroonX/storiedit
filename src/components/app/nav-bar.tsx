"use client";

import { CalendarDays, Clapperboard, House, WandSparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import { cn } from "cn";
import { YearDisc } from "@/components/wrapped/year-disc";
import { useSeason } from "@/hooks/use-season";
import { t } from "@/lib/words";

const ROUTES = [
  { href: "/", label: "Home", icon: House },
  { href: "/diary", label: "Diary", icon: Clapperboard },
  { href: "/studio", label: "Studio", icon: WandSparkles },
  { href: "/year", label: "Recap", icon: CalendarDays },
] as const;

/** Pages that need the whole screen bring their own way back, and visitors without an invite have nowhere to go yet. */
const WITHOUT_BAR = new Set(["/studio", "/wrapped", "/s", "/invite", "/privacy"]);

export function NavBar() {
  const pathname = usePathname();
  const season = useSeason();
  if (WITHOUT_BAR.has(pathname)) return null;

  return (
    <nav aria-label={t("Main")} className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex justify-center">
      <ul className="glass-bar pointer-events-auto flex gap-1 rounded-full p-1.5">
        {ROUTES.map(({ href, label, icon: Icon }, i) => {
          const active = pathname === href;
          return (
            <Fragment key={href}>
              {/* In the middle of the bar, for as long as it lasts. */}
              {season && i === ROUTES.length / 2 && (
                <li>
                  <Link href="/wrapped" className="flex h-12 items-center gap-2.5 rounded-full text-sm font-semibold sm:pr-4">
                    <YearDisc year={season} />
                    <span className="max-sm:sr-only">{t("Wrapped")}</span>
                  </Link>
                </li>
              )}
              <li>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex h-12 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors duration-200", season && "max-[23rem]:px-2.5", active ? "chosen" : "text-quiet hover:text-foreground")}
                >
                  <Icon aria-hidden className="size-5.5" />
                  <span className={cn(!active && "sr-only")}>{t(label)}</span>
                </Link>
              </li>
            </Fragment>
          );
        })}
      </ul>
    </nav>
  );
}
