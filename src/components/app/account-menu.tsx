"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useHandle } from "@/hooks/use-handle";
import { useT } from "@/hooks/use-t";
import { useLibrary } from "@/lib/store/library";
import { DiaryForm } from "./diary-form";
import { HandleField } from "./handle-field";

/** Whose diary is open. Pressing it switches to another username or signs cards differently. */
export function AccountMenu() {
  const t = useT();
  const handle = useHandle();
  const open = useLibrary((state) => state.library !== null);
  const [shown, setShown] = useState(false);
  if (!open) return null;
  return (
    <Popover open={shown} onOpenChange={setShown}>
      <PopoverTrigger asChild>
        <Button variant="glass" aria-label={t("Change username")} className="max-w-48 gap-1.5 px-4 text-sm">
          <span className="truncate">{handle ? `@${handle}` : t("Username")}</span>
          <ChevronDown aria-hidden className="size-4 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t("Change username")} className="w-[min(24rem,calc(100vw-2rem))] space-y-6 p-5">
        <div>
          <p className="mb-2.5 text-sm text-quiet">{t("Open another diary")}</p>
          <DiaryForm onOpened={() => setShown(false)} />
        </div>
        <HandleField />
      </PopoverContent>
    </Popover>
  );
}
