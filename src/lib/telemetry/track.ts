import { describeDevice } from "./device";
import { scrub, type Batch, type Kind } from "./events";

/**
 * Notes about how the site is used and what goes wrong, sent every few seconds and when the page closes.
 * A visit is a random number held in memory, so nothing is stored on the device.
 */
type Note = Batch["events"][number] & { at: number };

const FIRST_MS = 3_000;
const EVERY_MS = 10_000;
const MAX_ERRORS = 10;

let visit: string | null = null;
let device: Promise<Batch["device"]> | null = null;
let known: Batch["device"] = {};
let waiting: Note[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let off = false;
const seen = new Set<string>();

export function track(kind: Kind, name: string, detail?: Note["detail"]): void {
  if (typeof window === "undefined" || off || !name) return;
  device ??= describeDevice().then((found) => (known = found), () => known);
  waiting.push({ kind, name: name.slice(0, 300), page: location.pathname.slice(0, 200), ago: 0, detail, at: Date.now() });
  waiting = waiting.slice(-40);
  timer ??= setTimeout(() => void device!.then(() => flush()), visit ? EVERY_MS : FIRST_MS);
}

export function report(error: unknown, doing?: string): void {
  if (error instanceof DOMException && error.name === "AbortError") return;
  const { name, message, stack } = error instanceof Error ? error : { name: "Error", message: String(error), stack: undefined };
  const title = scrub(`${name}: ${message}`);
  // One fault can fire on every frame. Once is enough to know about it.
  if (seen.has(title) || seen.size >= MAX_ERRORS) return;
  seen.add(title);
  track("error", title, { stack: stack && scrub(stack).slice(0, 4000), while: doing });
}

/** Lets a request for an invite say which visit it came from. */
export const visitId = () => (visit ??= crypto.randomUUID?.() ?? null);

export function flush(closing = false): void {
  clearTimeout(timer);
  timer = undefined;
  if (!waiting.length || off) return;
  if (!visitId()) return;
  const now = Date.now();
  const events = waiting.map(({ at, ...note }) => ({ ...note, ago: Math.min(86_400_000, Math.max(0, now - at)) }));
  waiting = [];
  const body = JSON.stringify({ visit: visit!, device: known, events } satisfies Batch);
  if (closing) return void navigator.sendBeacon("/api/telemetry", body);
  fetch("/api/telemetry", { method: "POST", body, headers: { "content-type": "application/json" } })
    .then((answer) => (answer.ok ? answer.json() : null))
    // A copy of the site without a database says so, and is not asked again.
    .then((answer: { on: boolean } | null) => void (off = answer?.on === false))
    .catch(() => {});
}
