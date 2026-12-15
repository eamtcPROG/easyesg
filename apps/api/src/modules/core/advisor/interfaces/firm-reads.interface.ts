import type { FirmSide } from '../models/client-access.model';

/**
 * What a client reads of a firm, **inside the firm's own scoped query** (task 119.2; D-15; §12.5.6's task-119 row (1))
 * — called only within `FIRM_WORK.inFirm`, on its transaction, so row security answers for the firm alone and no
 * statement names the firm.
 */
export interface FirmReads {
  /**
   * The firm's name, who asked, and — where `withEnterers` — the people able to enter the client today: the firm's
   * active Organization Administrators, bound by no scope (182/144), and its active members whose staff scope names the
   * client (UC-204 step 2), A to Z.
   */
  firmSide(input: {
    readonly clientOrganizationId: string;
    readonly requestedBy: string | null;
    readonly withEnterers: boolean;
  }): Promise<FirmSide>;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const FIRM_READS = Symbol('FIRM_READS');
