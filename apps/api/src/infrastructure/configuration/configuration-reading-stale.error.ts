/** What a caller read and then found moved — a slot's revisions in force, or its open draft. */
export const STALE_READING = { REVISIONS: 'revisions', DRAFT: 'draft' } as const;

export type StaleReading = (typeof STALE_READING)[keyof typeof STALE_READING];

/**
 * A change refused because the slot is not as its author read it (task 295): another revision was put in force, or the
 * draft was saved, published or given up by someone else. An infrastructure error, as `ConfigurationRevisionMismatchError`
 * is — the store is generic, and the screen that changes a slot maps it onto its own refusal.
 */
export class ConfigurationReadingStaleError extends Error {
  constructor(readonly slot: { readonly kind: string; readonly scope: string; readonly moved: StaleReading }) {
    super(`Configuration ${slot.kind}/${slot.scope} no longer holds the ${slot.moved} the change was made against`);
    this.name = 'ConfigurationReadingStaleError';
  }
}
