import type {
  DataSubjectRequestFacts,
  DataSubjectRequestKind,
  DataSubjectRequestRecord,
} from '../models/data-subject-request.model';

/**
 * The record of data-subject requests, `audit.data_subject_request` (task 196; FR-207; `architecture.md` §12.5.6's
 * task-196 row (5)). **Append-only**: a record is written and read, and a correction is another record.
 */
export interface DataSubjectRequestStore {
  /**
   * One writer at a time over the whole store, under a transaction-scoped advisory lock: that one record stands per
   * ticket and kind, and that a record is corrected once, cannot be a key on a partitioned table, so each is judged by
   * a read that no other write can slip past. Whatever the work throws writes nothing.
   */
  run<T>(work: (store: DataSubjectRequestTransaction) => Promise<T>): Promise<T>;

  /** A page of every record kept, newest first, and how many there are. */
  page(query: { readonly skip: number; readonly take: number }): Promise<DataSubjectRequestPage>;
}

export interface DataSubjectRequestTransaction {
  /** When the ticket was sent, or `null` where none on record carries the reference. */
  ticketSentAt(query: { readonly reference: string }): Promise<Date | null>;

  find(query: { readonly id: string }): Promise<DataSubjectRequestRecord | null>;

  /** The id of the record standing for a ticket and kind — the one no other corrects — or `null`. */
  standing(query: { readonly reference: string; readonly kind: DataSubjectRequestKind }): Promise<string | null>;

  append(record: DataSubjectRequestFacts & { readonly corrects: string | null }): Promise<DataSubjectRequestRecord>;

  /**
   * Erases the account data of a ticket's sender (task 197; §12.5.6's task-197 row (2)) — through
   * `identity.erase_requester`, which takes the reference alone and finds the person itself. `null` where no ticket on
   * record carries the reference; nothing is erased where `heldBackBy` names an organization.
   */
  eraseRequester(query: { readonly reference: string }): Promise<RequesterErasure | null>;

  /** Asks the worker to forget the queue's finished jobs an erasure found, once this transaction commits (row (5)). */
  forgetJobs(input: { readonly recordId: string; readonly jobIds: readonly string[] }): Promise<void>;
}

export interface RequesterErasure {
  /** The organizations, by id, whose only administrator the person is while others are members. Empty once erased. */
  readonly heldBackBy: readonly string[];
  /** The finished jobs, by id, that carried a mail to the address. */
  readonly jobIds: readonly string[];
}

export interface DataSubjectRequestPage {
  readonly records: readonly DataSubjectRequestRecord[];
  readonly total: number;
}

/** DI token beside the interface, so a consumer imports one thing (P-7). */
export const DATA_SUBJECT_REQUEST_STORE = Symbol('DATA_SUBJECT_REQUEST_STORE');
