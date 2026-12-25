/** What people can send in from the site. */
export const FEEDBACK_KINDS = ["bug", "feature"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

/** Longest message, in characters. */
export const FEEDBACK_MAX = 2000;
