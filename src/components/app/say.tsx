"use client";

import { useT } from "@/hooks/use-t";
import type { Message } from "@/lib/i18n";

/** Translated text inside a server component. */
export function Say({ text }: { text: Message }) {
  return useT()(text);
}
