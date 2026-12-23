import { z } from "zod";

/** What a browser may send. Anything else is turned away, and long text is cut before it is sent. */
export const KINDS = ["page", "action", "diary", "speed", "error"] as const;
export type Kind = (typeof KINDS)[number];

const text = (max: number) => z.string().max(max);

export const Batch = z.object({
  visit: z.uuid(),
  device: z.record(text(40), z.union([text(300), z.number(), z.boolean(), z.null()])).refine((device) => Object.keys(device).length <= 30),
  events: z
    .array(
      z.object({
        kind: z.enum(KINDS),
        name: text(300).min(1),
        page: text(200),
        /** How long before sending it happened, so a wrong clock does no harm. */
        ago: z.number().int().min(0).max(86_400_000),
        detail: z.object({ value: z.number().optional(), stack: text(4000).optional(), while: text(100).optional() }).optional(),
      }),
    )
    .min(1)
    .max(40),
});

export type Batch = z.infer<typeof Batch>;

/** Errors can quote addresses, keys and emails. None of those help to find the fault, so they never leave the browser. */
export const scrub = (message: string): string =>
  message
    .replace(/[^\s@"'<>()]+@[^\s@"'<>()]+\.[a-z]{2,}/gi, "[email]")
    .replace(/\?[^\s"')]*/g, "")
    .replace(/#[^\s"')]{8,}/g, "")
    .replace(/\b(?=[\w-]*\d)[\w-]{28,}(\.[\w-]+)*/g, "[key]");
