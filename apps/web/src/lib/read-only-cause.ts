/**
 * Why S-07 is read-only, where it is — UX-13's three causes, named rather than collapsed, and two the product added: the
 * archive (task 214) and a monitor's reading (task 248.2).
 *
 * **Two of UX-13's three are reachable today.** A locked period is the report's `locked` — never its status, which reads
 * `filed` over the lock since task 47.5; a view-only membership is the caller's role in the active organization. The
 * third, a suspended entitlement
 * (UC-142), is task 54's and is absent from the vocabulary rather than present and unreachable —
 * a cause with no producer would be a screen state nothing can enter.
 *
 * **Here, outside `server/data/wizard.ts`, since task 272**: that module is `server-only`, and a finding's reader line is
 * chosen by the cause in client components — S-07's fields, S-08's rows and S-11's export warning. The derivation,
 * `readOnlyCauseOf`, stays with the reads.
 */
export const READ_ONLY_CAUSE = {
  /**
   * The report's entity is archived (FR-20 behaviour 7; task 214): read-only for everyone, for good — nothing restores
   * editing, there being no un-archive — while it can still be checked, exported and marked filed.
   */
  ARCHIVED: 'archived',
  /** UC-57: the reporting period is locked, so the report takes no writes from anyone (FR-22). */
  LOCKED: 'locked',
  /** A view-only membership (UC-17): the same screens without the edit affordances. */
  VIEWER: 'viewer',
  /**
   * A monitor's officer reading the report its client named (task 248.2; FR-225): nothing restores editing, the
   * organization reading through a monitor being no member of the client's.
   */
  MONITOR: 'monitor',
} as const;

export type ReadOnlyCause = (typeof READ_ONLY_CAUSE)[keyof typeof READ_ONLY_CAUSE];
