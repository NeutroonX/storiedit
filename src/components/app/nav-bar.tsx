"use client";

import { CalendarDays, Clapperboard, House, Users, WandSparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import { useT } from "@/hooks/use-t";

const ROUTES = [
  { href: "/", label: "Home", icon: House },
  { href: "/diary", label: "Diary", icon: Clapperboard },
  { href: "/studio", label: "Studio", icon: WandSparkles },
  { href: "/year", label: "Recap", icon: CalendarDays },
  { href: "/match", label: "Match", icon: Users },
] as const;

/** Pages that need the whole screen bring their own way back. */
const FULL_SCREEN = new Set(["/studio", "/s"]);

export function NavBar() {
  const t = useT();
  const pathname = usePathname();
  if (FULL_SCREEN.has(pathname)) return null;

  return (
    <nav aria-label={t("Main")} className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex justify-center">
      <ul className="glass-bar pointer-events-auto flex gap-1 rounded-full p-1.5">
        {ROUTES.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("flex h-12 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors duration-200", active ? "chosen" : "text-quiet hover:text-foreground")}
              >
                <Icon aria-hidden className="size-5.5" />
                <span className={cn(!active && "sr-only")}>{t(label)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
