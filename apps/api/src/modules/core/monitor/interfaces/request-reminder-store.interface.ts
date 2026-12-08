/**
 * The monitor's record of its reminders (task 251.2; FR-228 behaviour 5; `architecture.md` §12.5.6's task-251 row (4)) —
 * `core.monitor_request_reminder`, on the request's transaction, bound to the monitor. Read after the request's row is
 * locked, so two reminders racing over one request are judged one after the other.
 */
export interface RequestReminderStore {
  /** When the request was last reminded, or null where it never was. */
  lastSentAt(input: { readonly requestId: string }): Promise<Date | null>;
  record(input: { readonly requestId: string; readonly sentBy: string }): Promise<void>;
}

export const REQUEST_REMINDER_STORE = Symbol('REQUEST_REMINDER_STORE');
