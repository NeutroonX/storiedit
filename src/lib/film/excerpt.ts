const LONGEST = 220;

/** The opening sentences of a review, as many as fit on a card. Short reviews come back whole. */
export function excerpt(review: string | null): string | null {
  if (!review || review.length <= LONGEST) return review;
  const sentences = [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(review)].map((part) => part.segment);
  let opening = "";
  for (const sentence of sentences) {
    if (opening && opening.length + sentence.trimEnd().length > LONGEST) break;
    opening += sentence;
  }
  opening = opening.trim();
  if (opening.length <= LONGEST * 1.5) return opening;
  return `${opening.slice(0, opening.lastIndexOf(" ", LONGEST)).replace(/[\s,.;:–—-]+$/, "")}…`;
}
