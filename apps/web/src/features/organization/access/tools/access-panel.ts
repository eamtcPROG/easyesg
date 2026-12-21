/**
 * S-16's dialogues in the address (28 Sep 2026, project owner), so a reload, a pasted link or a notice's deep link
 * (UX-63) reopens any — UX-4, as §5.2 applies it to A-08's invitation form, whose spelling this is. **Each opens over
 * the view or the page it is about since task 289:**
 *
 * - over *People*, `?panel=invite`, `?panel=remind`, `?panel=role&person=<membership>` and, for an advisory firm or a
 *   monitoring organization, `?panel=clients&person=<account>`; a reminder opened from a person's row carries them as
 *   `&person=<membership>` too;
 * - over *Advisors*, `?panel=review&relationship=<id>`, a firm's request, and `?panel=code`, the access code;
 * - over *Monitoring*, `?panel=monitor-review&relationship=<id>`, a monitoring organization's request;
 * - over a firm's page, `?panel=change` and `?panel=revoke`, and over a monitoring organization's, `?panel=monitor-revoke`
 *   and `?panel=monitor-name|monitor-unname&request=<id>`. **The page is the relationship**, so these four name none.
 *
 * `moved-panel.ts` leads an address from before the views were apart to the one its dialogue is over now.
 *
 * **Its own module rather than `access.ts`'s view**, because the two are read by different tiers. The
 * view — filter, order, page — is the server's: the section parses it and the read is made from it.
 * The panel changes nothing the server reads, so the browser opens and closes it without a request
 * (`history.pushState`, which Next's router follows), and a view in the section's props would be a
 * copy of the address that stopped being true the moment a dialogue opened.
 */

/** The query parameters: which dialogue, which person, which relationship and which report request it is about. */
export const ACCESS_PANEL_PARAM = 'panel';
export const ACCESS_PERSON_PARAM = 'person';
export const ACCESS_RELATIONSHIP_PARAM = 'relationship';
export const ACCESS_REQUEST_PARAM = 'request';

export const ACCESS_PANEL = {
  /** UC-60 — the invitation form. */
  INVITE: 'invite',
  /** UC-175 — the reminder form. */
  REMIND: 'remind',
  /** UC-62, UC-64 — a member's role changed (task 289; in its own cell until then), opened from their row. */
  ROLE: 'role',
  /** UC-197 — an advisory firm's colleague's clients (task 116.6), opened from their row with them chosen. */
  CLIENTS: 'clients',
  /** UC-201, UC-202 — a firm's waiting request, granted or declined (task 119.1), with the relationship. */
  REVIEW: 'review',
  /** FR-195 behaviour 7 — a granted firm's scope and last day changed (task 119.4), over its page. */
  CHANGE: 'change',
  /** UC-203 — a granted firm's access revoked (task 119.3), over its page. */
  REVOKE: 'revoke',
  /** UC-198 — an access code generated for a firm to identify the organization by (task 119.5). */
  CODE: 'code',
  /** UC-221, UC-222 — a monitoring organization's waiting request, granted or declined (task 246), with the relationship. */
  MONITOR_REVIEW: 'monitor-review',
  /** UC-223 — a monitoring organization's access revoked (task 246), over its page. */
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

/** One of the address's identifiers, as text or none: an empty one names nothing. */
const named = (params: Pick<URLSearchParams, 'get'>, param: string): string | null => {
  const value = params.get(param);
  return value === null || value === '' ? null : value;
};

/** The person the address names, and none unless this is the dialogue open: a stray `person` beside another chooses nobody. */
const personOf = (params: Pick<URLSearchParams, 'get'>, panel: AccessPanel): string | null =>
  readAccessPanel(params) === panel ? named(params, ACCESS_PERSON_PARAM) : null;

/**
 * The membership a reminder opens with, or none. Whether it is someone the reminder may go to is the form's question,
 * answered against the people it was offered, not the address's.
 */
export const readRemindPerson = (params: Pick<URLSearchParams, 'get'>): string | null =>
  personOf(params, ACCESS_PANEL.REMIND);

/** The membership whose role is being changed (task 289), or none; whether the list holds it is the dialogue's question. */
export const readRolePerson = (params: Pick<URLSearchParams, 'get'>): string | null =>
  personOf(params, ACCESS_PANEL.ROLE);

/**
 * The account a client choice is for (task 116.6), or none. `person` carries an
 * account here, where the reminder's and the role's carry a membership: the scope is the account's, as the api names
 * it. Whether it is a colleague whose clients may be chosen is the dialogue's question, answered against the rows it
 * was drawn with.
 */
export const readClientsPerson = (params: Pick<URLSearchParams, 'get'>): string | null =>
  personOf(params, ACCESS_PANEL.CLIENTS);

/** The dialogues opened for a person, which carry them as `&person=`. */
const PERSON_PANELS: readonly AccessPanel[] = [ACCESS_PANEL.REMIND, ACCESS_PANEL.ROLE, ACCESS_PANEL.CLIENTS];

/** The dialogues over a list that answer one request, a firm's (task 119) or a monitoring organization's (task 246). */
const RELATIONSHIP_PANELS: readonly AccessPanel[] = [ACCESS_PANEL.REVIEW, ACCESS_PANEL.MONITOR_REVIEW];

/** The dialogues about one report request, which carry it as `&request=<id>` (task 247). */
const REQUEST_PANELS: readonly AccessPanel[] = [ACCESS_PANEL.MONITOR_NAME, ACCESS_PANEL.MONITOR_UNNAME];

/**
 * The report request a dialogue is about (task 247), or none — and none unless one of its dialogues is open. Whether it
 * is an open request the dialogue may act on is the dialogue's question, as the relationship's is.
 */
export const readRequest = (params: Pick<URLSearchParams, 'get'>): string | null => {
  const panel = readAccessPanel(params);
  return panel !== null && REQUEST_PANELS.includes(panel) ? named(params, ACCESS_REQUEST_PARAM) : null;
};

/**
 * The relationship a review is about (tasks 119, 246), or none — and none unless a review is open. Whether it is a
 * request still waiting is the dialogue's question, answered against the entries its view was drawn with.
 */
export const readRelationship = (params: Pick<URLSearchParams, 'get'>): string | null => {
  const panel = readAccessPanel(params);
  return panel !== null && RELATIONSHIP_PANELS.includes(panel) ? named(params, ACCESS_RELATIONSHIP_PARAM) : null;
};

/** The query that opens a dialogue on arrival, with the relationship it answers where it answers one. */
export const panelQuery = (panel: AccessPanel, relationshipId: string | null = null): string => {
  const params = new URLSearchParams({ [ACCESS_PANEL_PARAM]: panel });
  if (relationshipId !== null) params.set(ACCESS_RELATIONSHIP_PARAM, relationshipId);
  return params.toString();
};

/**
 * The address with a dialogue opened or closed, **everything else kept** — the filter, the order and
 * the page stay what the reader was looking at, so closing returns them to the same list. `person`
 * travels with the dialogues opened for one, `relationship` with a review and `request` with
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
  const { panel } = input;
  const params = new URLSearchParams(input.search);
  const carry = (param: string, value: string | null): void => {
    if (value === null) params.delete(param);
    else params.set(param, value);
  };
  const about = (panels: readonly AccessPanel[], id: string | null | undefined): string | null =>
    panel !== null && panels.includes(panel) ? (id ?? null) : null;

  carry(ACCESS_PANEL_PARAM, panel);
  carry(ACCESS_PERSON_PARAM, about(PERSON_PANELS, input.person));
  carry(ACCESS_RELATIONSHIP_PARAM, about(RELATIONSHIP_PANELS, input.relationship));
  carry(ACCESS_REQUEST_PARAM, about(REQUEST_PANELS, input.request));

  const query = params.toString();
  return query ? `${input.pathname}?${query}` : input.pathname;
};
