import type { ClientPeriod } from '../models/board.model';
import type { NamedEntity } from '../models/roster.model';

/**
 * What a firm reads of one client, **inside that client's own scoped query** (task 118; D-15; §12.5.6's task-118 row,
 * *the per-client read*) — called only within `CLIENT_WORK.inClient`, on its transaction, so row security answers for
 * the client and the grant's entities alone, and no statement names an organization or an entity.
 */
export interface ClientReads {
  /** The entities the grant opens, by name — every entity the binding reaches (182/151, S-40). */
  grantedEntities(): Promise<readonly NamedEntity[]>;

  /**
   * Every open period — unlocked, of an entity not archived — of the entities the binding reaches, with its report's
   * stored roll-up counts (FR-200; task 41.3).
   */
  openPeriods(): Promise<readonly ClientPeriod[]>;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const CLIENT_READS = Symbol('CLIENT_READS');
