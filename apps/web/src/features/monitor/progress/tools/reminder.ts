import type { ProgressEntry, RemindLateClientsRequest } from '@easyesg/contracts';

/**
 * S-47's reminder (task 251.2; FR-228; UC-233; `architecture.md` §12.5.6's task-251 row (4)): which rows it may reach,
 * the dialogue's place in the address, and the request a ticked form becomes. **Which rows is the api's**: a row is
 * offered where the board says `remindable` — overdue, and not reminded in the last 24 hours — so the browser restates no
 * rule of the throttle's, and a row the api would refuse is never ticked. Pure, so each rule is a unit spec.
 */

/**
 * The api's bound on the note (`RemindLateClientsRequestDto`), restated so a person meets it before sending — S-16's
 * reminder's precedent. **The contract publishes it**, so `reminder.spec.ts` holds this copy to `openapi/v1.json`.
 */
export const REMINDER_NOTE_MAX_LENGTH = 500;

/** The dialogue S-47's address can open, under `?panel=` (UX-4): the reminder, its one. */
export const PROGRESS_PANEL = { REMIND: 'remind' } as const;

export type ProgressPanel = (typeof PROGRESS_PANEL)[keyof typeof PROGRESS_PANEL];

export const PROGRESS_PANEL_PARAM = 'panel';

const PROGRESS_PANELS: readonly string[] = Object.values(PROGRESS_PANEL);

/** The dialogue the address names, or none. Untrusted like every parameter: an unknown value reads as none. */
export const readProgressPanel = (params: Pick<URLSearchParams, 'get'>): ProgressPanel | null => {
  const value = params.get(PROGRESS_PANEL_PARAM);
  return value !== null && PROGRESS_PANELS.includes(value) ? (value as ProgressPanel) : null;
};

/** The address with the dialogue opened or closed, the view kept. */
export const progressPanelHref = (input: {
  readonly pathname: string;
  readonly search: string;
  readonly panel: ProgressPanel | null;
}): string => {
  const params = new URLSearchParams(input.search);
  if (input.panel === null) params.delete(PROGRESS_PANEL_PARAM);
  else params.set(PROGRESS_PANEL_PARAM, input.panel);
  const query = params.toString();
  return query ? `${input.pathname}?${query}` : input.pathname;
};

/** The rows the reminder may reach — from every row the reader sees, never the page shown, so a filter hides none. */
export const remindableEntries = (entries: readonly ProgressEntry[]): readonly ProgressEntry[] =>
  entries.filter((entry) => entry.remindable);

/** The form: one box per remindable request, keyed by its id, and the note. */
export interface ReminderFields {
  readonly note: string;
  readonly chosen: Readonly<Record<string, boolean>>;
}

/**
 * The request a ticked form becomes, in the board's order — or `null` where nothing is ticked, which the form says at
 * the boxes rather than sending. A note of nothing but spaces is none.
 */
export const reminderRequest = (input: {
  readonly fields: ReminderFields;
  readonly entries: readonly ProgressEntry[];
}): RemindLateClientsRequest | null => {
  const requestIds = input.entries
    .filter((entry) => input.fields.chosen[entry.request.id] === true)
    .map((entry) => entry.request.id);
  if (requestIds.length === 0) return null;
  const note = input.fields.note.trim();
  return { requestIds, note: note === '' ? null : note };
};
