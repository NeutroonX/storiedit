"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Dialog } from "@/components/dialog";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/lib/store/settings";
import { t } from "@/lib/words";
import { Walking } from "./walking";

/** Says once a season that Wrapped is there. `whole` is false when the export it is made from still has to be brought. */
export function WrappedReady({ year, films, whole, posters }: { year: number; films: number; whole: boolean; posters: string[] }) {
  const { announced, setAnnounced } = useSettings();
  const [open, setOpen] = useState(announced !== year);
  const close = () => {
    setOpen(false);
    setAnnounced(year);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && close()}
      size="sm"
      className="overflow-hidden rounded-4xl! bg-black! [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:tracking-[-0.035em] [&_p]:text-[15px] [&_p]:text-balance [&>div]:px-6"
      title={t(whole ? "Your {year} Wrapped is ready" : "Your {year} Wrapped is here", { year })}
      description={t(!whole ? "Open it with your Letterboxd ZIP. Here until 30 January." : films === 1 ? "{n} film, one story. Here until 30 January." : "{n} films, one story. Here until 30 January.", { n: films })}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="glass" size="lg" onClick={close}>{t("Later")}</Button>
          <Button asChild size="lg" className="flex-1">
            <Link href="/wrapped" onClick={close}>{whole && <Play aria-hidden className="fill-current" />}{t(whole ? "Play" : "Bring my ZIP")}</Link>
          </Button>
        </div>
      }
    >
      <Walking figures={String(year)} posters={posters} className="-mx-6 h-52 w-[calc(100%+3rem)]!" />
    </Dialog>
  );
}
