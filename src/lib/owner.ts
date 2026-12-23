/** The first master code also opens the owner's page. */
export const OWNER = "master-1";

/** What the owner's page shows. */
export interface OwnerReport {
  connected: boolean;
  totals: { visits: number; people: number; errors: number };
  people: { invite: string; email: string; joinedAt: string; sentAt: string | null; usedAt: string | null }[];
  errors: { id: number; at: string; name: string; page: string | null; detail: { stack?: string; while?: string } | null; visit: Visit | null }[];
  visits: (Visit & { id: string; started_at: string; seen_at: string; ip: string | null; region: string | null })[];
  /** Both reach back 90 days, newest first. */
  diaries: (Happening & { name: string })[];
  clicks: Happening[];
  usage: { kind: "page" | "action"; name: string; times: number; visits: number }[];
  speed: { name: string; samples: number; value: number }[];
}

export interface Happening {
  at: string;
  visit: string;
  by: { invite: string | null } | null;
}

export interface Visit {
  invite: string | null;
  country: string | null;
  city: string | null;
  app: string | null;
  device: Record<string, string | number | boolean | null>;
}
