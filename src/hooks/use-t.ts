import { useMemo } from "react";
import { translate, translateLoose, type Message, type Values } from "@/lib/i18n";
import { useSettings } from "@/lib/store/settings";

/** Text in the reader's language: `t("Undo")`, or `t.error(error)` for a caught error. */
export function useT() {
  const locale = useSettings((state) => state.locale);
  return useMemo(
    () =>
      Object.assign((message: Message, values?: Values) => translate(locale, message, values), {
        locale,
        error: (error: unknown) => translateLoose(locale, error instanceof Error ? error.message : "Something went wrong. Try again."),
      }),
    [locale],
  );
}
