import type { AdvisorEntryPath } from '../models/advisor-entry.model';

/**
 * A person's ways into a client through the firms they belong to (task 117.1; FR-199) — read by the switch, before the
 * session names the client, on a transaction of its own that binds only the person: the request's may be bound to the
 * organization being left, under which no firm's relationship is readable. `AuthGuard` reads the same rows inside its
 * own identity read, through the same statement.
 */
export interface AdvisorEntryPaths {
  /** Every firm the account is an active member of that has a relationship with the client, its latest one each. */
  pathsInto(input: { readonly accountId: string; readonly clientOrganizationId: string }): Promise<
    readonly AdvisorEntryPath[]
  >;
}

/** DI token beside the interface, so a consumer imports one thing (CLAUDE.md, P-7). */
export const ADVISOR_ENTRY_PATHS = Symbol('ADVISOR_ENTRY_PATHS');
