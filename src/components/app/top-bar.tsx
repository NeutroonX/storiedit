"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/words";
import { AccountMenu } from "./account-menu";
import { SettingsMenu } from "./settings-menu";

/** The name of the app or a way back on the left, controls on the right. Someone still outside gets no controls, and a page that is not about a diary leaves out whose is open. */
export function TopBar({ back = false, locked = false, account = true, children }: { back?: boolean; locked?: boolean; account?: boolean; children?: React.ReactNode }) {
  const router = useRouter();
  return (
    <header className="relative z-20 mx-auto flex w-full max-w-7xl items-center gap-2 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-3 sm:px-8">
      {back ? (
        // A page opened from a link has nowhere to go back to, so it leads to the diary.
        <Button variant="glass" size="icon" aria-label={t("Back")} onClick={() => (history.length > 1 ? router.back() : router.push("/diary"))}>
          <ChevronLeft aria-hidden />
        </Button>
      ) : (
        <Link href="/" className="display rounded-lg text-xl [word-spacing:0.12em]">Storied IT</Link>
      )}
      <div className="ml-auto flex items-center gap-2">
        {children}
        {account && !back && !locked && <AccountMenu />}
        {!locked && <SettingsMenu />}
      </div>
    </header>
  );
}
