import {
  ORGANIZATION_TYPE,
  RELATIONSHIP_STATE,
  type AdvisorRelationship,
  type MonitorRelationship,
  type OfficerLimit,
  type StaffScope,
} from '@easyesg/contracts';

/**
 * S-16's firm half (task 116.6; FR-191, UC-197; `design_spec.md` S-16's *firm's half*): which clients each of an
 * advisory firm's people may enter, as the *Clients* column says it and the dialogue that sets it offers it.
 *
 * **Pure, beside the screen's other rules**: the section reads, this decides the arm and the words' data, and the
 * column and the dialogue draw. A region rather than a flag, because the column has three things to say — nothing
 * for an organization that reports for itself, *could not be read*, and the clients — and a flag would leave the
 * second unrepresentable.
 *
 * **Since task 245.3 a monitoring organization's officers too** (FR-214; `architecture.md` §12.5.6's task-245 row (8),
 * (9)): the same column and the same dialogue over the monitor's clients, with **the opposite default** — an officer no
 * limit names follows every client, where a firm's colleague no scope names enters none. So a region that has
 * something to say carries whose people it is about, `follower`, and `scopes` holds only the people a row names.
 */
export const FIRM_ARM = {
  /** The organization reports for itself: no column, no control, and the reminder offered as before. */
  NOT_FIRM: 'not_firm',
  /** A firm whose clients or scopes could not be read: the column says so, and no row offers the control. */
  UNREADABLE: 'unreadable',
  /** A firm, its open clients and its people's scopes read. */
  READY: 'ready',
} as const;

/** Whose people a region is about: an advisory firm's colleagues, or a monitoring organization's officers (task 245.3). */
export type ClientFollower = typeof ORGANIZATION_TYPE.ADVISOR | typeof ORGANIZATION_TYPE.MONITOR;

/** One client a scope may name: open, waiting for the client's answer or granted (§12.5.6's task-116 row (7)). */
export interface FirmClient {
  readonly id: string;
  /** As the relationship copied it (row (9)); null for a relationship written before the copy, drawn as unnamed. */
  readonly name: string | null;
  /** The client has not answered yet — the scope may be prepared, and entry still waits for the grant (117.1). */
  readonly waiting: boolean;
}

export type FirmRegion =
  | { readonly arm: typeof FIRM_ARM.NOT_FIRM }
  | { readonly arm: typeof FIRM_ARM.UNREADABLE; readonly follower: ClientFollower }
  | {
      readonly arm: typeof FIRM_ARM.READY;
      readonly follower: ClientFollower;
      readonly clients: readonly FirmClient[];
      /**
       * Each member's clients by account. A member absent from it is scoped to none at a firm (182/144) and follows
       * every client at a monitor (FR-214) — `followsEveryClient` says which.
       */
      readonly scopes: Readonly<Record<string, readonly string[]>>;
    };

export const firmRegion = (input: {
  readonly firm: boolean;
  readonly staff: { readonly clients: readonly AdvisorRelationship[]; readonly scopes: readonly StaffScope[] } | null;
}): FirmRegion => {
  if (!input.firm) return { arm: FIRM_ARM.NOT_FIRM };
  if (input.staff === null) return { arm: FIRM_ARM.UNREADABLE, follower: ORGANIZATION_TYPE.ADVISOR };
  return {
    arm: FIRM_ARM.READY,
    follower: ORGANIZATION_TYPE.ADVISOR,
    clients: input.staff.clients.map((relationship) => ({
      id: relationship.clientOrganizationId,
      name: relationship.clientName,
      waiting: relationship.state === RELATIONSHIP_STATE.PENDING,
    })),
    scopes: Object.fromEntries(input.staff.scopes.map((scope) => [scope.accountId, scope.clientOrganizationIds])),
  };
};

/**
 * A monitoring organization's officer half (task 245.3; FR-214): its assignable clients — open and naming an
 * organization, `pending` or `active`; a request still waiting for its company names none yet (row (8)) — and each
 * limited officer's clients. An officer the api lists with no limit is left out of `scopes`, as one it does not list.
 */
export const monitorRegion = (input: {
  readonly staff: { readonly clients: readonly MonitorRelationship[]; readonly limits: readonly OfficerLimit[] } | null;
}): FirmRegion => {
  if (input.staff === null) return { arm: FIRM_ARM.UNREADABLE, follower: ORGANIZATION_TYPE.MONITOR };
  const clients: FirmClient[] = [];
  for (const relationship of input.staff.clients) {
    const open = relationship.state === RELATIONSHIP_STATE.PENDING || relationship.state === RELATIONSHIP_STATE.ACTIVE;
    if (!open || relationship.clientOrganizationId === null) continue;
    clients.push({
      id: relationship.clientOrganizationId,
      name: relationship.clientName,
      waiting: relationship.state === RELATIONSHIP_STATE.PENDING,
    });
  }
  const scopes: Record<string, readonly string[]> = {};
  for (const limit of input.staff.limits) {
    if (limit.clientOrganizationIds !== null) scopes[limit.accountId] = limit.clientOrganizationIds;
  }
  return { arm: FIRM_ARM.READY, follower: ORGANIZATION_TYPE.MONITOR, clients, scopes };
};

/**
 * Whether a member follows every client with no list of their own (task 245.3): a monitor's officer no limit names
 * (FR-214's default). Never at a firm, whose default is none, and never where nothing was read.
 */
export const followsEveryClient = (input: { readonly region: FirmRegion; readonly accountId: string }): boolean =>
  input.region.arm === FIRM_ARM.READY &&
  input.region.follower === ORGANIZATION_TYPE.MONITOR &&
  !Object.hasOwn(input.region.scopes, input.accountId);

/**
 * The open clients a member's scope names, in the firm's order of its clients. A client the scope still names whose
 * relationship has closed is left out: it stops entry by its state (row (7)), so naming it would say a person may
 * enter where they may not.
 */
export const clientsOf = (input: { readonly region: FirmRegion; readonly accountId: string }): readonly FirmClient[] => {
  if (input.region.arm !== FIRM_ARM.READY) return [];
  const scope = new Set(input.region.scopes[input.accountId] ?? []);
  return input.region.clients.filter((client) => scope.has(client.id));
};

/**
 * Whether a row offers the control: a firm's or a monitor's region read whole, a member, and not an administrator, whom
 * no scope and no limit binds.
 */
export const mayChooseClients = (input: { readonly region: FirmRegion; readonly administrator: boolean }): boolean =>
  input.region.arm === FIRM_ARM.READY && !input.administrator;

/**
 * Whose words the client choice speaks in (task 245.3): a firm's colleague's clients, or a monitor's officer's — the
 * latter offering *all clients* first. The catalogue namespace beneath `organization.access`, per follower.
 */
export const CLIENTS_DIALOG = {
  [ORGANIZATION_TYPE.ADVISOR]: 'clientsDialog',
  [ORGANIZATION_TYPE.MONITOR]: 'officerDialog',
} as const satisfies Record<ClientFollower, string>;

export type ClientsDialog = (typeof CLIENTS_DIALOG)[ClientFollower];

/** What the client choice says in place of its form (task 116.6) — each a reason there is nothing to choose. */
export const CLIENTS_STATE = {
  /** The firm's clients or scopes could not be read. */
  UNAVAILABLE: 'unavailable',
  /** The address names no colleague on this page whose clients may be chosen. */
  UNKNOWN_PERSON: 'unknownPerson',
  /** The firm has no open client yet. */
  NO_CLIENTS: 'noClients',
} as const;

export type ClientsState = (typeof CLIENTS_STATE)[keyof typeof CLIENTS_STATE];
