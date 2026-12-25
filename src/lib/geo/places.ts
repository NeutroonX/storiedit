import { MIDDLES } from "./atlas";
import type { Point } from "./globe";

/** A country's code and the point its name belongs to. */
export interface Place extends Point {
  code: string;
}

const middles = new Map(MIDDLES.split(" ").map((item): [string, Place] => {
  const [lat, lon] = item.slice(2).split(",").map((tenths) => Number(tenths) / 10);
  return [item.slice(0, 2), { code: item.slice(0, 2), lat, lon }];
}));

/** Film pages name countries in their own way, and some of those are on no map today. */
const OTHER_NAMES: Record<string, string> = {
  usa: "US", "united states of america": "US", uk: "GB", "great britain": "GB",
  ussr: "RU", "soviet union": "RU", "russian federation": "RU",
  czechoslovakia: "CZ", "czech republic": "CZ", "east germany": "DE", "west germany": "DE",
  yugoslavia: "RS", "serbia and montenegro": "RS", macedonia: "MK",
  turkey: "TR", turkiye: "TR", burma: "MM", myanmar: "MM", "viet nam": "VN", "lao peoples democratic republic": "LA",
  "republic of korea": "KR", "democratic peoples republic of korea": "KP",
  "hong kong": "HK", macau: "MO", macao: "MO", palestine: "PS", "state of palestine": "PS", "palestinian territory": "PS",
  "islamic republic of iran": "IR", "syrian arab republic": "SY", "libyan arab jamahiriya": "LY",
  congo: "CG", "democratic republic of congo": "CD", "democratic republic of the congo": "CD", zaire: "CD",
  "ivory coast": "CI", "cape verde": "CV", swaziland: "SZ", "east timor": "TL", "brunei darussalam": "BN", "holy see": "VA",
};

const plain = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f'’.]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/gi, " ").trim().toLowerCase();

let known: Map<string, string> | null = null;

/** Finds a country by the name a film page gives it. */
export function placeOf(name: string): Place | null {
  if (!known) {
    const names = new Intl.DisplayNames("en", { type: "region" });
    known = new Map([...middles.keys()].map((code) => [plain(names.of(code) ?? code), code]));
    for (const [other, code] of Object.entries(OTHER_NAMES)) known.set(other, code);
  }
  return middles.get(known.get(plain(name)) ?? "") ?? null;
}
