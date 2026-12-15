/**
 * A report's filing told to whoever followed it (task 251.1; FR-228 behaviour 2 — *the monitor … of its filing*): each
 * monitoring organization whose open request names the report is told, **on the filing's own transaction**, an outbox
 * row that commits with the mark or not at all. A port of this context because the filing is its act; what a request is
 * and whom it tells are the monitoring domain's, behind the adapter. A report no request names announces nothing.
 */
export interface FilingAnnouncements {
  filed(input: { readonly reportId: string }): Promise<void>;
}

export const FILING_ANNOUNCEMENTS = Symbol('FILING_ANNOUNCEMENTS');
