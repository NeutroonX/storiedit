import { id } from "./id";

export type Locale = "en" | "id";
export type Message = keyof typeof id;
export type Values = Record<string, string | number>;

const fill = (text: string, values?: Values) => (values ? text.replace(/\{(\w+)\}/g, (whole, name) => String(values[name] ?? whole)) : text);

export const translate = (locale: Locale, message: Message, values?: Values): string =>
  fill(locale === "id" ? id[message] : message, values);

/** For text that arrives from elsewhere, such as an error: unknown text is shown as it came. */
export function translateLoose(locale: Locale, text: string): string {
  return text in id ? translate(locale, text as Message) : text;
}
