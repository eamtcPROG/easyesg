/**
 * Where a record card's commit stands (task 288; `design_spec.md` S-13, UX-86). Directive-free, so a Server Component
 * reads the value and not a client reference.
 *
 * - `REST` — at the card's foot, wherever that is.
 * - `STICKY` — at the window's foot while the card's own is below it, so a form taller than the window keeps its commit
 *   in view. The card then keeps a focused field clear of it (WCAG 2.2 SC 2.4.11).
 */
export const RECORD_FOOT = { REST: 'rest', STICKY: 'sticky' } as const;

export type RecordFoot = (typeof RECORD_FOOT)[keyof typeof RECORD_FOOT];
