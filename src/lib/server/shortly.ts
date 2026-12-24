/** Keeps an answer for a moment, so that asking again right away costs nothing. Failures are not kept. */
export function shortly<T>(ms: number, load: () => Promise<T>): () => Promise<T> {
  let kept: { at: number; answer: Promise<T> } | null = null;
  return () => {
    if (kept && Date.now() - kept.at < ms) return kept.answer;
    const mine = (kept = { at: Date.now(), answer: load() });
    mine.answer.catch(() => {
      if (kept === mine) kept = null;
    });
    return mine.answer;
  };
}
