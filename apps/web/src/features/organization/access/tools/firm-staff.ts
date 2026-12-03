import { RELATIONSHIP_STATE, type AdvisorRelationship, type StaffScope } from '@easyesg/contracts';

/**
 * S-16's firm half (task 116.6; FR-191, UC-197; `design_spec.md` S-16's *firm's half*): which clients each of an
 * advisory firm's people may enter, as the *Clients* column says it and the dialogue that sets it offers it.
 *
 * **Pure, beside the screen's other rules**: the section reads, this decides the arm and the words' data, and the
 * column and the dialogue draw. A region rather than a flag, because the column has three things to say — nothing
 * for an organization that reports for itself, *could not be read*, and the clients — and a flag would leave the
 * second unrepresentable.
 */
export const FIRM_ARM = {
  /** The organization reports for itself: no column, no control, and the reminder offered as before. */
  NOT_FIRM: 'not_firm',
  /** A firm whose clients or scopes could not be read: the column says so, and no row offers the control. */
  UNREADABLE: 'unreadable',
  /** A firm, its open clients and its people's scopes read. */
  READY: 'ready',
} as const;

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
  | { readonly arm: typeof FIRM_ARM.UNREADABLE }
  | {
      readonly arm: typeof FIRM_ARM.READY;
      readonly clients: readonly FirmClient[];
      /** Each member's scope by account; a member absent from it is scoped to none (182/144). */
      readonly scopes: Readonly<Record<string, readonly string[]>>;
    };

export const firmRegion = (input: {
  readonly firm: boolean;
  readonly staff: { readonly clients: readonly AdvisorRelationship[]; readonly scopes: readonly StaffScope[] } | null;
}): FirmRegion => {
  if (!input.firm) return { arm: FIRM_ARM.NOT_FIRM };
  if (input.staff === null) return { arm: FIRM_ARM.UNREADABLE };
  return {
    arm: FIRM_ARM.READY,
    clients: input.staff.clients.map((relationship) => ({
      id: relationship.clientOrganizationId,
      name: relationship.clientName,
      waiting: relationship.state === RELATIONSHIP_STATE.PENDING,
    })),
    scopes: Object.fromEntries(input.staff.scopes.map((scope) => [scope.accountId, scope.clientOrganizationIds])),
  };
};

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

/** Whether a row offers the control: a firm read whole, a member, and not an administrator, whom no scope binds. */
export const mayChooseClients = (input: { readonly region: FirmRegion; readonly administrator: boolean }): boolean =>
  input.region.arm === FIRM_ARM.READY && !input.administrator;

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
