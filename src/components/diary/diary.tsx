"use client";

import { ArrowDownWideNarrow, Check, Search, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { cn } from "cn";
import { Chip } from "@/components/app/chip";
import { NoDiary } from "@/components/app/no-diary";
import { TopBar } from "@/components/app/top-bar";
import { filmHref } from "@/components/home/diary-home";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useStart } from "@/hooks/use-start";
import { useT } from "@/hooks/use-t";
import { useRoom, useTints } from "@/hooks/use-tints";
import { formatDate, formatRating } from "@/lib/card/templates/parts";
import { ORDERS, SHELF_IDS, SHELVES, type OrderId, type ShelfId } from "@/lib/film/shelves";
import type { DiaryEntry, Library } from "@/lib/film/types";
import { translate, type Locale } from "@/lib/i18n";
import { useLibrary } from "@/lib/store/library";
import { DiaryPoster } from "./diary-poster";

const PAGE = 48;
const MAX_SET = 9;

export function Diary() {
  const { library, ready } = useLibrary();
  if (!ready) return <main aria-busy className="min-h-dvh" />;
  if (!library) return <NoDiary title="No diary open" text="Open a Letterboxd diary to pick films from it." />;
  return <OpenDiary library={library} />;
}

function OpenDiary({ library }: { library: Library }) {
  const t = useT();
  const start = useStart();
  const close = useLibrary((state) => state.close);
  const asked = useSearchParams().get("show");
  const [shelf, setShelf] = useState<ShelfId>(SHELF_IDS.find((id) => id === asked) ?? "all");
  const [order, setOrder] = useState<OrderId>("watched");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [picked, setPicked] = useState<DiaryEntry[] | null>(null);
  const { entries } = library;
  const [tint] = useTints(entries[0]?.poster);
  useRoom(tint, entries[0]?.poster);

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return entries.filter((entry) => SHELVES[shelf].test(entry) && (!words || entry.title.toLowerCase().includes(words))).sort(ORDERS[order].compare);
  }, [entries, shelf, query, order]);

  const toggle = (entry: DiaryEntry) => {
    setPicked((films) => {
      if (!films) return films;
      if (films.some((film) => film.id === entry.id)) return films.filter((film) => film.id !== entry.id);
      return films.length < MAX_SET ? [...films, entry] : films;
    });
  };

  return (
    <div className="pb-[calc(var(--nav-space)+4rem)]">
      <TopBar />
      <main className="mx-auto max-w-7xl px-5 pt-4 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h1 className="display text-4xl sm:text-6xl">{library.username ? `@${library.username}` : t("Diary")}</h1>
          <Button variant="ghost" className="-mx-5" onClick={close}>{t("Open another diary")}</Button>
        </div>

        <div className="no-scrollbar -mx-5 mt-6 flex gap-2 overflow-x-auto px-5 py-1 sm:-mx-8 sm:px-8" role="group" aria-label={t("Filter films")}>
          {SHELF_IDS.map((id) => {
            const count = entries.filter(SHELVES[id].test).length;
            if (!count) return null;
            return (
              <Chip
                key={id}
                active={shelf === id}
                onClick={() => {
                  setShelf(id);
                  setLimit(PAGE);
                }}
              >
                {t(SHELVES[id].name)} <span className="ml-1 font-normal tabular-nums opacity-75">{count}</span>
              </Chip>
            );
          })}
        </div>

        <div className="mt-4 mb-7 flex gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search aria-hidden className="absolute top-1/2 left-4.5 size-5 -translate-y-1/2 text-quiet" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t("Find a film in this diary")} placeholder={t("Find a film")} className="pl-12" />
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="glass" size="icon" className="size-12" aria-label={t("Sort: {order}", { order: t(ORDERS[order].name) })}><ArrowDownWideNarrow aria-hidden /></Button>
            </PopoverTrigger>
            <PopoverContent className="w-60 p-2" aria-label={t("Sort films")}>
              {(Object.keys(ORDERS) as OrderId[]).map((id) => (
                <PopoverClose key={id} aria-pressed={order === id} onClick={() => setOrder(id)} className="flex min-h-12 w-full items-center justify-between rounded-2xl px-3 text-left font-medium hover:bg-raised">
                  {t(ORDERS[id].name)}
                  {order === id && <Check aria-hidden className="size-5 text-tint" />}
                </PopoverClose>
              ))}
            </PopoverContent>
          </Popover>
          <Button variant={picked ? "light" : "glass"} className="h-12" onClick={() => setPicked(picked ? null : [])}>{t(picked ? "Cancel" : "Pick several")}</Button>
        </div>

        {shown.length ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
            {shown.slice(0, limit).map((entry) => (
              <li key={entry.id} className="min-w-0 [content-visibility:auto] [contain-intrinsic-size:auto_18rem]">
                <Tile entry={entry} order={picked && picked.findIndex((film) => film.id === entry.id)} onToggle={() => toggle(entry)} locale={t.locale} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-16 text-quiet">{t("No films match “{query}”.", { query })}</p>
        )}

        {shown.length > limit && (
          <Button variant="glass" size="lg" className="mx-auto mt-12 flex" onClick={() => setLimit(limit + PAGE)}>
            {t("Show {n} more", { n: Math.min(PAGE, shown.length - limit) })}
          </Button>
        )}
      </main>

      {picked && (
        <div className="fixed inset-x-0 bottom-26 z-40 flex justify-center px-5" role="status">
          <div className="glass-bar flex items-center gap-3 rounded-full py-1.5 pr-1.5 pl-5 text-sm font-medium">
            {picked.length < 2 ? t("Pick two to nine films") : t("{n} films picked", { n: picked.length })}
            <Button disabled={picked.length < 2} onClick={() => start({ kind: "set", title: t(picked.length === 4 ? "Four favourites" : "Watching lately"), films: picked })}>
              {t("Make a card")}
            </Button>
            <Button variant="ghost" size="icon" aria-label={t("Stop picking")} onClick={() => setPicked(null)}><X aria-hidden /></Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Opens the film, or while picking a set, joins it. `order` is null unless picking. */
function Tile({ entry, order, onToggle, locale }: { entry: DiaryEntry; order: number | null; onToggle: () => void; locale: Locale }) {
  const chosen = order !== null && order >= 0;
  const inside = (
    <>
      <span className="relative block">
        <DiaryPoster entry={entry} className={cn("transition-opacity group-hover:opacity-80", order !== null && !chosen && "opacity-55")} />
        {chosen && <span className="absolute top-2.5 right-2.5 flex size-8 items-center justify-center rounded-full bg-white text-sm font-bold text-black tabular-nums">{order + 1}</span>}
      </span>
      <span className="mt-3 block truncate font-semibold">{entry.title}</span>
      <span className="block truncate text-sm text-quiet">{caption(entry, locale)}</span>
    </>
  );
  const frame = "group block w-full rounded-2xl text-left";
  if (order === null) return <Link href={filmHref(entry)} className={frame}>{inside}</Link>;
  return <button type="button" aria-pressed={chosen} onClick={onToggle} className={frame}>{inside}</button>;
}

function caption(entry: DiaryEntry, locale: Locale): string {
  return [entry.rating !== null && `★ ${formatRating(entry.rating)}`, formatDate(entry.watchedOn, locale)].filter(Boolean).join(", ") || translate(locale, "Not dated");
}
