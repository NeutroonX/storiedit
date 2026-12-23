import type { Visit } from "@/lib/owner";

/** The model where the browser gives one. Computers never do, and some phones keep it to themselves. */
export const device = ({ device: { system, model, touch } }: Pick<Visit, "device">) => `${model ?? (/^Android/.test(String(system)) ? "Phone or tablet" : touch ? "Computer with touch" : "Computer")}, ${system}`;
export const place = (visit: Pick<Visit, "city" | "country"> | null) => [visit?.city, visit?.country].filter(Boolean).join(", ") || "Unknown place";
