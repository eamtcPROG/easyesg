/**
 * Which of S-32's two artboards a region is drawn for (tasks 227, 234) — a signed-in reader's (01) or a visitor's (02).
 * **In `components/shared/` on one test: is it read by more than one sibling?** The topic cards and the downloads both
 * draw by it, and the section chooses.
 */
export const CARDS_FOR = { MEMBER: 'member', VISITOR: 'visitor' } as const;
export type CardsFor = (typeof CARDS_FOR)[keyof typeof CARDS_FOR];
