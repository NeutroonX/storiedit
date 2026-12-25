import type { FeedbackKind } from "@/lib/feedback";

/** How visits made with the first master code are marked. The same code signs in to the owner's page. */
export const OWNER = "master-1";

/** What the owner's page shows. */
export interface OwnerReport {
  connected: boolean;
  totals: { visits: number; people: number; errors: number };
  /** Codes go out by themselves, without the owner. */
  auto: boolean;
  people: { id: string; invite: string; email: string; joinedAt: string; sentAt: string | null; usedAt: string | null; status: "waiting" | "declined" | "sent"; asked: Asked | null }[];
  /** Bugs and wishes, newest first. */
  messages: (Pick<Visit, "invite" | "device"> & { id: string; kind: FeedbackKind; text: string; at: string; page: string; doneAt: string | null })[];
  signIns: SignIn[];
  errors: { id: number; at: string; name: string; page: string | null; detail: { stack?: string; while?: string } | null; visit: Visit | null }[];
  visits: (Visit & { id: string; started_at: string; seen_at: string; ip: string | null; region: string | null })[];
  /** Both reach back 90 days, newest first. */
  diaries: (Happening & { name: string })[];
  clicks: Happening[];
  usage: { kind: "page" | "action"; name: string; times: number; visits: number }[];
  speed: { name: string; samples: number; value: number }[];
}

/** The visit in which someone asked for an invite. */
export type Asked = Pick<Visit, "country" | "city" | "device"> & { id: string; ip: string | null };

export interface SignIn {
  at: string;
  ok: boolean;
  device: string;
  place: string | null;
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
