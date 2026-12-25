/** How much of a review a card shows, in characters it aims for. */
const LENGTHS = { short: 220, medium: 600, full: 1300 };
export type ReviewLength = keyof typeof LENGTHS;

/** The most a card or its link carries. An excerpt may run half as long again to end with its sentence. */
export const LONGEST_REVIEW = 2000;

/** The opening sentences of a review, as many as fit the length asked for. Short reviews come back whole. */
export function excerpt(review: string | null, length: ReviewLength = "short"): string | null {
  const longest = LENGTHS[length];
  if (!review || review.length <= longest) return review;
  const sentences = [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(review)].map((part) => part.segment);
  let opening = "";
  for (const sentence of sentences) {
    if (opening && opening.length + sentence.trimEnd().length > longest) break;
    opening += sentence;
  }
  opening = opening.trim();
  if (opening.length <= longest * 1.5) return opening;
  return `${opening.slice(0, opening.lastIndexOf(" ", longest)).replace(/[\s,.;:–—-]+$/, "")}…`;
}
