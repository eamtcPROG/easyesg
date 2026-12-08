/**
 * The writing half of the client's record of openings (task 248.1; FR-220 behaviour 3, FR-225 behaviour 5; §12.5.6's
 * task-248 row (2)): one row per report an entry reads, written **before** the session is pointed at the client, on a
 * transaction of its own bound to the client and the officer — the request's may be bound to the organization being
 * left. A write that fails refuses the entry; the database's insert policy admits only a report the client names to the
 * monitor over an active relationship.
 */
export interface ReportOpeningRecorder {
  record(input: {
    readonly clientOrganizationId: string;
    readonly officerAccountId: string;
    readonly openings: readonly { readonly monitorOrganizationId: string; readonly monitorName: string; readonly reportId: string }[];
  }): Promise<void>;
}

export const REPORT_OPENING_RECORDER = Symbol('REPORT_OPENING_RECORDER');
