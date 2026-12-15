/**
 * The monitor's half of adding a client, on the request's own transaction bound to the monitor (task 245.1; FR-215).
 * Every statement reads or writes rows whose `organization_id` is the monitor, so none names it.
 */
export type MonitorClientKey = { readonly clientOrganizationId: string } | { readonly email: string };

export interface MonitorRequestStore {
  /** The monitor's request lock for the rest of the transaction — the advisor's shape (task 116.7). */
  lockMonitor(): Promise<void>;

  /** Whether a relationship with the organization is `pending` or `active`, or a request to the address waits. */
  hasOpen(input: MonitorClientKey): Promise<boolean>;

  /** When the monitor last created a relationship with that client, whatever became of it; null for never. */
  lastRequestedAt(input: MonitorClientKey): Promise<Date | null>;

  /** The waiting requests the monitor created since midnight in the cap's zone (§12.5.6's task-245 row (4)). */
  invitationsToday(): Promise<number>;

  /** Creates the relationship `pending` to an organization, and answers its id; null where the open key refused it. */
  createPending(input: { readonly clientOrganizationId: string; readonly clientName: string }): Promise<string | null>;

  /**
   * Creates a waiting request — `pending`, naming no organization — holding the typed name, its folded key and the
   * address, and answers its id; null where the waiting key refused it.
   */
  createWaiting(input: {
    readonly email: string;
    readonly clientName: string;
    readonly nameKey: string;
  }): Promise<string | null>;
}

export const MONITOR_REQUEST_STORE = Symbol('MONITOR_REQUEST_STORE');
