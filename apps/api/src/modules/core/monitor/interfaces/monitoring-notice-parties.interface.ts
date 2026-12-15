/** The client as its notices need it: its name, its Organization Administrators, and the editors a reminder adds. */
export interface MonitoringNoticeClient {
  readonly name: string;
  readonly administrators: readonly string[];
  /** Who holds edit access to the named report's entity (`editAudience`) — empty where no report was asked about. */
  readonly editors: readonly string[];
}

/** The monitor as its notices need it: its name, and the people who work the client (row (2)). */
export interface MonitoringNoticeMonitor {
  readonly name: string;
  /** Its active Administrators, and each active officer whose limit admits the client — every one where none is set. */
  readonly recipients: readonly string[];
}

/** A request as its deadline notice needs it, read bound to the client (row (3)). */
export interface RequestDeadline {
  readonly fiscalYear: number;
  /** The report named in answer, or null while none is. */
  readonly named: {
    readonly reportId: string;
    readonly entityName: string;
    /** Filed, or reading ready to file — a report owed no deadline notice (FR-228 behaviour 3; BR-NOT-4). */
    readonly settled: boolean;
  } | null;
}

/**
 * The side a `TENANT_WORK` unit is bound to, read for FR-228's notices on the worker (task 251.1; §12.5.6's task-251 row
 * (2)) — **bound**, so row security answers for that organization alone, and each side read under its own binding.
 */
export interface MonitoringNoticeParties {
  /** The bound client, or null where it is gone; the named report's editors where `reportId` names one. */
  client(input: { readonly reportId: string | null }): Promise<MonitoringNoticeClient | null>;
  /** The bound monitor, or null where it is gone, with the people who work this client. */
  monitor(input: { readonly clientOrganizationId: string }): Promise<MonitoringNoticeMonitor | null>;
  /** Bound to the client: every request of the relationship, whose deadline notices an end of access withdraws. */
  requestsOf(input: { readonly relationshipId: string }): Promise<readonly string[]>;
  /** Bound to the client: an open request's year and named report, or null where it is withdrawn or gone. */
  deadlineOf(input: { readonly requestId: string }): Promise<RequestDeadline | null>;
}

export const MONITORING_NOTICE_PARTIES = Symbol('MONITORING_NOTICE_PARTIES');
