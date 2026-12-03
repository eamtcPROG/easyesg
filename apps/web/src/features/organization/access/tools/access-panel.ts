/**
 * S-16's dialogues in the address (28 Sep 2026, project owner): `?panel=invite` is the invitation form
 * open over the list, `?panel=remind` the reminder's and, for an advisory firm, `?panel=clients` a colleague's clients
 * (task 116.6), so a reload or a pasted link reopens any —
 * UX-4, as §5.2 applies it to A-08's invitation form, whose spelling this is. A reminder opened from a
 * person's row carries them as `&person=<membership>`, so the form opens with them chosen.
 *
 * **Its own module rather than `access.ts`'s view**, because the two are read by different tiers. The
 * view — filter, order, page — is the server's: the section parses it and the read is made from it.
 * The panel changes nothing the server reads, so the browser opens and closes it without a request
 * (`history.pushState`, which Next's router follows), and a view in the section's props would be a
 * copy of the address that stopped being true the moment a dialogue opened.
 */

/** The query parameters: which dialogue, and whom a reminder is for. */
export const ACCESS_PANEL_PARAM = 'panel';
export const ACCESS_PERSON_PARAM = 'person';

export const ACCESS_PANEL = {
  /** UC-60 — the invitation form. */
  INVITE: 'invite',
  /** UC-175 — the reminder form. */
  REMIND: 'remind',
  /** UC-197 — an advisory firm's colleague's clients (task 116.6), opened from their row with them chosen. */
  CLIENTS: 'clients',
} as const;

export type AccessPanel = (typeof ACCESS_PANEL)[keyof typeof ACCESS_PANEL];

const PANELS: readonly string[] = Object.values(ACCESS_PANEL);

/**
 * The dialogue the address names, or none. Untrusted like every parameter: an unknown value opens
 * nothing rather than a dialogue about the query string.
 */
export const readAccessPanel = (params: Pick<URLSearchParams, 'get'>): AccessPanel | null => {
  const value = params.get(ACCESS_PANEL_PARAM);
  return value !== null && PANELS.includes(value) ? (value as AccessPanel) : null;
};

/**
 * The membership a reminder opens with, or none — and none unless the reminder is the dialogue open, so
 * a stray `person` beside the invitation form chooses nothing. Whether it is someone the reminder may go
 * to is the form's question, answered against the people it was offered, not the address's.
 */
export const readRemindPerson = (params: Pick<URLSearchParams, 'get'>): string | null => {
  if (readAccessPanel(params) !== ACCESS_PANEL.REMIND) return null;
  const person = params.get(ACCESS_PERSON_PARAM);
  return person === null || person === '' ? null : person;
};

/**
 * The account a client choice is for (task 116.6), or none — and none unless that dialogue is open. `person` carries an
 * account here, where the reminder's carries a membership: the scope is the account's, as the api names it. Whether it
 * is a colleague whose clients may be chosen is the dialogue's question, answered against the rows it was drawn with.
 */
export const readClientsPerson = (params: Pick<URLSearchParams, 'get'>): string | null => {
  if (readAccessPanel(params) !== ACCESS_PANEL.CLIENTS) return null;
  const person = params.get(ACCESS_PERSON_PARAM);
  return person === null || person === '' ? null : person;
};

/**
 * The address with a dialogue opened or closed, **everything else kept** — the filter, the order and
 * the page stay what the reader was looking at, so closing returns them to the same list. `person`
 * travels with the reminder and the client choice alone, and leaves with them.
 */
export const accessPanelHref = (input: {
  readonly pathname: string;
  readonly search: string;
  readonly panel: AccessPanel | null;
  readonly person?: string | null;
}): string => {
  const params = new URLSearchParams(input.search);
  if (input.panel === null) params.delete(ACCESS_PANEL_PARAM);
  else params.set(ACCESS_PANEL_PARAM, input.panel);
  const person =
    input.panel === ACCESS_PANEL.REMIND || input.panel === ACCESS_PANEL.CLIENTS ? (input.person ?? null) : null;
  if (person === null) params.delete(ACCESS_PERSON_PARAM);
  else params.set(ACCESS_PERSON_PARAM, person);
  const query = params.toString();
  return query ? `${input.pathname}?${query}` : input.pathname;
};
