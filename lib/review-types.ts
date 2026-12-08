export type ReviewAnswer = { question: string; answer: string };

/** A review only counts as done once at least one reflection answer is saved, not when the page was merely opened. */
export function reviewAnswered(answersJson: string | null | undefined): boolean {
  if (!answersJson) return false;
  try {
    return (JSON.parse(answersJson) as ReviewAnswer[]).some((a) => a.answer?.trim());
  } catch {
    return false;
  }
}
