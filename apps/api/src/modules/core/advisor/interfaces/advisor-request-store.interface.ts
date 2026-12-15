/**
 * The firm's half of a request, on the request's own transaction bound to the firm (task 116.7). Every statement reads
 * or writes rows whose `organization_id` is the firm — the INSERT policy admits nothing else — so none names it.
 */
export interface AdvisorRequestStore {
  /**
   * Takes the firm's request lock for the rest of the transaction, so two requests of one firm judge the open
   * relationships, the throttle and the roster count one after the other — the seat gate's shape (task 142).
   */
  lockFirm(): Promise<void>;

  /** Whether a relationship with the client is `pending` or `active` (182/146). */
  hasOpen(input: { readonly clientOrganizationId: string }): Promise<boolean>;

  /** When the firm last created a relationship with the client, whatever became of it; null for never (task-116 row (4)). */
  lastRequestedAt(input: { readonly clientOrganizationId: string }): Promise<Date | null>;

  /** The firm's `pending` and `active` relationships — the roster the client quota counts (182/149). */
  countOpen(): Promise<number>;

  /**
   * Creates the relationship `pending`, its requester the bound account, and answers its id — which the request's
   * notice names (task 121.1). Answers null where the open-relationship key refused it — a request racing past
   * `hasOpen` in another firm's lock cannot, but one of the same firm on another replica's transaction is the case the
   * index exists for.
   */
  createPending(input: { readonly clientOrganizationId: string; readonly clientName: string }): Promise<string | null>;
}

export const ADVISOR_REQUEST_STORE = Symbol('ADVISOR_REQUEST_STORE');
