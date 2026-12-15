import type { LegalDate } from '@api/contracts/types/time';
import type { CompletionStatus, Counts } from '@api/modules/core/validation/models/roll-up.model';

/**
 * S-42's board (task 118.3; FR-200; §12.5.6's task-118 row). Not a TypeORM entity (AD-14 constraint 1).
 */

/** One open period of a granted entity, as the client's own scoped query reads it. */
export interface ClientPeriod {
  readonly entityId: string;
  readonly entityName: string;
  readonly periodId: string;
  readonly fiscalYear: number;
  readonly periodStart: LegalDate;
  readonly periodEnd: LegalDate;
  readonly dueDate: LegalDate | null;
  /** The report's stored roll-up counts (task 41.3) — `null` where the period has no report or it was never validated. */
  readonly counts: Counts | null;
}

/** A board row: the period as read, with the three figures derived for display. */
export interface BoardRow extends Omit<ClientPeriod, 'counts'> {
  /** 182/133's whole calendar days to the due date in its own zone, negative when overdue; `null` with no due date. */
  readonly daysRemaining: number | null;
  /** Resolved and reasoned over all, as a whole percentage rounded down — `null` with no roll-up (OQ-26 (8)). */
  readonly completionPercent: number | null;
  /** The roll-up's derived status (182/18) — *not started* with no roll-up. */
  readonly validation: CompletionStatus;
}

/** Whether a client's rows were read. A failed read names its client and nothing else (S-42's *partial* state). */
export const BOARD_CLIENT_OUTCOME = {
  READ: 'read',
  UNAVAILABLE: 'unavailable',
} as const;

export type BoardClientOutcome = (typeof BOARD_CLIENT_OUTCOME)[keyof typeof BOARD_CLIENT_OUTCOME];

export interface BoardClient {
  readonly relationshipId: string;
  readonly clientOrganizationId: string;
  readonly clientName: string | null;
  readonly outcome: BoardClientOutcome;
  /** Empty for a grant covering no entity (182/148) and for an unavailable read. */
  readonly rows: readonly BoardRow[];
}
