/**
 * S-16's dialogues in the address (28 Sep 2026, project owner): `?panel=invite` is the invitation form
 * open over the list, `?panel=remind` the reminder's and, for an advisory firm, `?panel=clients` a colleague's clients
 * (task 116.6); for a company, `?panel=review|change|revoke&relationship=<id>` a firm's request or grant and
 * `?panel=code` the access code (task 119), and `?panel=monitor-review|monitor-revoke&relationship=<id>` a monitoring
 * organization's request or access (task 246), and `?panel=monitor-name|monitor-unname&request=<id>` the report named
 * in answer to a monitor's request, or its naming ended (task 247) — so a reload, a pasted link or a notice's deep link (UX-63) reopens any —
 * UX-4, as §5.2 applies it to A-08's invitation form, whose spelling this is. A reminder opened from a
 * person's row carries them as `&person=<membership>`, so the form opens with them chosen.
 *
 * **Its own module rather than `access.ts`'s view**, because the two are read by different tiers. The
 * view — filter, order, page — is the server's: the section parses it and the read is made from it.
 * The panel changes nothing the server reads, so the browser opens and closes it without a request
 * (`history.pushState`, which Next's router follows), and a view in the section's props would be a
 * copy of the address that stopped being true the moment a dialogue opened.
 */

/** The query parameters: which dialogue, whom a reminder is for, and which relationship a dialogue is about. */
export const ACCESS_PANEL_PARAM = 'panel';
export const ACCESS_PERSON_PARAM = 'person';
export const ACCESS_RELATIONSHIP_PARAM = 'relationship';
export const ACCESS_REQUEST_PARAM = 'request';

export const ACCESS_PANEL = {
  /** UC-60 — the invitation form. */
  INVITE: 'invite',
  /** UC-175 — the reminder form. */
  REMIND: 'remind',
  /** UC-197 — an advisory firm's colleague's clients (task 116.6), opened from their row with them chosen. */
  CLIENTS: 'clients',
  /** UC-201, UC-202 — a firm's waiting request, granted or declined (task 119.1), with the relationship. */
  REVIEW: 'review',
  /** FR-195 behaviour 7 — a granted firm's scope and last day changed (task 119.4), with the relationship. */
  CHANGE: 'change',
  /** UC-203 — a granted firm's access revoked (task 119.3), with the relationship. */
  REVOKE: 'revoke',
  /** UC-198 — an access code generated for a firm to identify the organization by (task 119.5). */
  CODE: 'code',
  /** UC-221, UC-222 — a monitoring organization's waiting request, granted or declined (task 246), with the relationship. */
  MONITOR_REVIEW: 'monitor-review',
  /** UC-223 — a monitoring organization's access revoked (task 246), with the relationship. */
  MONITOR_REVOKE: 'monitor-revoke',
  /** UC-227 — the report that answers a monitoring organization's request named (task 247), with the request. */
  MONITOR_NAME: 'monitor-name',
  /** UC-227's other half — the report named in answer no longer shared (task 247), with the request. */
  MONITOR_UNNAME: 'monitor-unname',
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
 * The dialogues about one relationship, which carry it as `&relationship=<id>`: an advisory firm's three (task 119) and
 * a monitoring organization's two (task 246).
 */
const RELATIONSHIP_PANELS: readonly AccessPanel[] = [
  ACCESS_PANEL.REVIEW,
  ACCESS_PANEL.CHANGE,
  ACCESS_PANEL.REVOKE,
  ACCESS_PANEL.MONITOR_REVIEW,
  ACCESS_PANEL.MONITOR_REVOKE,
];

/** The dialogues about one report request, which carry it as `&request=<id>` (task 247). */
const REQUEST_PANELS: readonly AccessPanel[] = [ACCESS_PANEL.MONITOR_NAME, ACCESS_PANEL.MONITOR_UNNAME];

/**
 * The report request a dialogue is about (task 247), or none — and none unless one of its dialogues is open. Whether it
 * is an open request the dialogue may act on is the dialogue's question, as the relationship's is.
 */
export const readRequest = (params: Pick<URLSearchParams, 'get'>): string | null => {
  const panel = readAccessPanel(params);
  if (panel === null || !REQUEST_PANELS.includes(panel)) return null;
  const request = params.get(ACCESS_REQUEST_PARAM);
  return request === null || request === '' ? null : request;
};

/**
 * The relationship a dialogue is about (tasks 119, 246), or none — and none unless one of its dialogues is open. Whether
 * it is an entry that dialogue may act on is the dialogue's question, answered against the entries its region was drawn
 * with.
 */
export const readRelationship = (params: Pick<URLSearchParams, 'get'>): string | null => {
  const panel = readAccessPanel(params);
  if (panel === null || !RELATIONSHIP_PANELS.includes(panel)) return null;
  const relationship = params.get(ACCESS_RELATIONSHIP_PARAM);
  return relationship === null || relationship === '' ? null : relationship;
};

/**
 * The address with a dialogue opened or closed, **everything else kept** — the filter, the order and
 * the page stay what the reader was looking at, so closing returns them to the same list. `person`
 * travels with the reminder and the client choice alone, `relationship` with the dialogues about one and `request` with
 * the dialogues about a report request, and each leaves with them.
 */
export const accessPanelHref = (input: {
  readonly pathname: string;
  readonly search: string;
  readonly panel: AccessPanel | null;
  readonly person?: string | null;
  readonly relationship?: string | null;
  readonly request?: string | null;
}): string => {
  const params = new URLSearchParams(input.search);
  if (input.panel === null) params.delete(ACCESS_PANEL_PARAM);
  else params.set(ACCESS_PANEL_PARAM, input.panel);
  const person =
    input.panel === ACCESS_PANEL.REMIND || input.panel === ACCESS_PANEL.CLIENTS ? (input.person ?? null) : null;
  if (person === null) params.delete(ACCESS_PERSON_PARAM);
  else params.set(ACCESS_PERSON_PARAM, person);
  const relationship =
    input.panel !== null && RELATIONSHIP_PANELS.includes(input.panel) ? (input.relationship ?? null) : null;
  if (relationship === null) params.delete(ACCESS_RELATIONSHIP_PARAM);
  else params.set(ACCESS_RELATIONSHIP_PARAM, relationship);
  const request = input.panel !== null && REQUEST_PANELS.includes(input.panel) ? (input.request ?? null) : null;
  if (request === null) params.delete(ACCESS_REQUEST_PARAM);
  else params.set(ACCESS_REQUEST_PARAM, request);
  const query = params.toString();
  return query ? `${input.pathname}?${query}` : input.pathname;
};
