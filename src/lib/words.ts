export type Values = Record<string, string | number>;

/** Fills the gaps in a sentence: `t("Card for {title}", { title })`. */
export const t = (text: string, values?: Values): string =>
  values ? text.replace(/\{(\w+)\}/g, (whole, name) => String(values[name] ?? whole)) : text;

/** What to tell the reader about a caught error. */
export const explain = (error: unknown): string => (error instanceof Error ? error.message : "Something went wrong. Try again.");
