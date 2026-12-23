interface Brand {
  brand: string;
  version: string;
}

/** What newer Chromium browsers tell a page when asked. */
export interface Hints {
  brands?: Brand[];
  fullVersionList?: Brand[];
  platform?: string;
  platformVersion?: string;
  model?: string;
  mobile?: boolean;
}

const BROWSERS: [name: string, pattern: RegExp][] = [
  ["Instagram", /Instagram ([\d.]+)/],
  ["Samsung Internet", /SamsungBrowser\/([\d.]+)/],
  ["Opera", /(?:OPR|OPT)\/([\d.]+)/],
  ["Edge", /Edg(?:A|iOS)?\/([\d.]+)/],
  ["Firefox", /(?:Firefox|FxiOS)\/([\d.]+)/],
  ["Chrome", /(?:Chrome|CriOS)\/([\d.]+)/],
  ["Safari", /Version\/([\d.]+).*Safari/],
];

const major = (version: string | undefined) => version?.split(".")[0] ?? "";

export function readAgent(agent: string, hints: Hints = {}): { browser: string; system: string; model: string | null } {
  const found = BROWSERS.map(([name, pattern]) => ({ name, version: pattern.exec(agent)?.[1] })).find(({ version }) => version);
  const browser = found ? `${found.name} ${major(found.version)}` : "Unknown browser";

  const apple = /(?:iPhone|iPad).*? OS ([\d_]+)/.exec(agent);
  const android = /Android ([\d.]+)(?:; ([^;)]+))?/.exec(agent);
  const model = hints.model || (/iPhone/.test(agent) ? "iPhone" : /iPad/.test(agent) ? "iPad" : null);
  // Chrome reports every phone as a "K" unless it is asked through hints.
  const named = android?.[2] && !/^(K|Mobile|Tablet|rv:.*)$/.test(android[2]) ? android[2].replace(/ Build.*/, "") : null;

  if (apple) return { browser, system: `iOS ${apple[1].replaceAll("_", ".")}`, model };
  if (android) return { browser, system: `Android ${major(hints.platformVersion) || android[1]}`, model: model || named };
  // Windows 11 calls itself 10 everywhere but here, where it is 13 and up.
  if (/Windows/.test(agent)) return { browser, system: hints.platformVersion ? `Windows ${Number(major(hints.platformVersion)) >= 13 ? 11 : 10}` : "Windows", model };
  if (/Mac OS X/.test(agent)) return { browser, system: hints.platformVersion ? `macOS ${hints.platformVersion}` : "macOS", model };
  if (/CrOS/.test(agent)) return { browser, system: "ChromeOS", model };
  return { browser, system: /Linux/.test(agent) ? "Linux" : "Unknown system", model };
}

interface Extras {
  userAgentData?: Hints & { getHighEntropyValues(names: string[]): Promise<Hints> };
  deviceMemory?: number;
  connection?: { effectiveType?: string; saveData?: boolean };
}

export async function describeDevice(): Promise<Record<string, string | number | boolean | null>> {
  const { userAgentData, deviceMemory, connection } = navigator as Navigator & Extras;
  const hints = await userAgentData?.getHighEntropyValues(["model", "platformVersion", "fullVersionList"]).catch(() => undefined);
  const from = document.referrer && new URL(document.referrer).host !== location.host ? new URL(document.referrer).host : null;
  const read = readAgent(navigator.userAgent, hints);
  // An iPad says it is a Mac, but no Mac has a touch screen.
  if (read.system === "macOS" && navigator.maxTouchPoints > 1) Object.assign(read, { system: "iPadOS", model: "iPad" });
  return {
    ...read,
    screen: `${screen.width}×${screen.height}`,
    window: `${innerWidth}×${innerHeight}`,
    sharpness: Math.round(devicePixelRatio * 100) / 100,
    touch: navigator.maxTouchPoints > 0,
    dark: matchMedia("(prefers-color-scheme: dark)").matches,
    installed: matchMedia("(display-mode: standalone)").matches,
    language: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    cores: navigator.hardwareConcurrency ?? null,
    memory: deviceMemory ?? null,
    connection: connection?.effectiveType ?? null,
    saveData: connection?.saveData ?? null,
    from,
    campaign: new URLSearchParams(location.search).get("utm_source")?.slice(0, 100) ?? null,
  };
}
