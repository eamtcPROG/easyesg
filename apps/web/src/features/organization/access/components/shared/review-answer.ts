/**
 * Which of a review's two answers was pressed — the one whose button shows the wait. **In `components/shared/` on one
 * test: is it read by more than one sibling?** The advisor's review form and the monitor's both read it.
 */
export const REVIEW_ANSWER = { GRANT: 'grant', DECLINE: 'decline' } as const;

export type ReviewAnswer = (typeof REVIEW_ANSWER)[keyof typeof REVIEW_ANSWER];
