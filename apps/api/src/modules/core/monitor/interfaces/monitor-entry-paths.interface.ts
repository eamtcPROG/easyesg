import type { MonitorClientPath, MonitorEntryPath } from '../models/monitor-entry.model';

/**
 * A person's ways into a client through the monitoring organizations they belong to (task 248.1; FR-225) — the advisor's
 * `AdvisorEntryPaths` for the monitor: read by the switch and by `GET /memberships` on a transaction of their own that
 * binds only the person. `AuthGuard` reads the same rows inside its identity read, through the same statement.
 */
export interface MonitorEntryPaths {
  /** Every monitor the account is an active member of that has a relationship with the client, its latest one each. */
  pathsInto(input: { readonly accountId: string; readonly clientOrganizationId: string }): Promise<
    readonly MonitorEntryPath[]
  >;

  /** Every client the account's monitors have a relationship with, the latest one per monitor and client. */
  clientPaths(input: { readonly accountId: string }): Promise<readonly MonitorClientPath[]>;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const MONITOR_ENTRY_PATHS = Symbol('MONITOR_ENTRY_PATHS');
