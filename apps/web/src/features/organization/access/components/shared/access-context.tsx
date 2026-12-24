'use client';

import { useSearchParams } from 'next/navigation';
import { createContext, use, useCallback, useMemo, useReducer } from 'react';
import type { ReactNode } from 'react';
import { accessRowKey, type AccessRow } from '../../tools/access';
import {
  ACCESS_PANEL,
  accessPanelHref,
  readAccessPanel,
  readClientsPerson,
  readRelationship,
  readRemindPerson,
  readRequest,
  readRolePerson,
  type AccessPanel,
} from '../../tools/access-panel';
import {
  ACCESS_EVENT,
  INITIAL_ACCESS_STATE,
  accessReducer,
  type AccessState,
  type Confirmation,
  type PlacedNotice,
} from '../../tools/access-state';

/**
 * What one of S-16's views or pages holds while it is worked — which dialogue the address opens, the one notice and the
 * action running — in one place its regions read from (26 Aug 2026, project owner's review of the first cut).
 *
 * The first version was one component that owned everything and passed it down through a table's column definitions into
 * its cells. Every one of those props existed only because a cell is five levels below the state it needs — a
 * `DataTable` renders its own rows, so there is no way to hand a cell anything except through the column. That is a
 * context-shaped problem: the consumers are *reached* by a library in between rather than being the owner's children.
 *
 * **The state itself is a reducer, in `tools/access-state.ts`** — pure, and tested there. This file is
 * the wiring: it turns a reducer plus the address into what a region calls.
 *
 * **One provider per view and per page since task 289**, where one had held the whole screen. The views are addresses
 * now, so a notice belongs to the place it was earned in: said over *Advisors*, it has nothing to say over *People*. **It
 * takes no data**: what only *People* reads — its rows, its seats, its firm half — is `people-context.tsx`'s, and the
 * other places read this alone.
 *
 * **In `components/shared/` on one test: is it read by more than one sibling?** Every view's section and both pages
 * provide it, and their notices, controls and dialogues read it.
 *
 * **What this is not.** It holds no server state — nothing here caches or refetches what the Server Component read. It
 * is the interaction's own: which action is running, what the last one said, what is being confirmed.
 * That is precisely the residue `apps/web/CLAUDE.md` says belongs in React context, and precisely
 * not the "cache server state twice" reach it warns against.
 *
 * **TanStack Query was considered here and does not fit** (26 Aug 2026). Its
 * cache would hold a second copy of rows the Server Component already renders, keyed client-side,
 * which is the same duplication that rules out a global store; and its `useMutation` would wrap a
 * Server Action whose pending, error and success this file already reads from the action's own
 * outcome, adding a dependency to re-express `useTransition`. Query earns its place when a screen polls
 * or drains a queue; this one does neither.
 *
 * **`useCallback` and `useMemo` are load-bearing here, not decoration.** A context value rebuilt
 * every render re-renders every consumer, and the consumers are two per row. `reactCompiler` is off
 * with a recorded reason, so nothing does this automatically. `dispatch` is stable by construction,
 * so every behaviour below has an empty dependency list rather than one that must be kept honest.
 */
interface AccessContextValue extends AccessState {
  /** The membership a reminder opened with, from its row's action — `null` when opened any other way. */
  readonly remindPerson: string | null;
  /** The membership whose role is being changed, from its row's action — `null` unless that dialogue is open. */
  readonly rolePerson: string | null;
  /** The account whose clients are being chosen, from its row's action — `null` unless that dialogue is open. */
  readonly clientsPerson: string | null;
  /** The request a review answers — an advisory firm's (task 119) or a monitoring organization's (task 246). */
  readonly relationship: string | null;
  /** The report request a naming dialogue is about (task 247); `null` unless one of those is open. */
  readonly request: string | null;
  readonly ask: (confirmation: Confirmation) => void;
  readonly dismiss: () => void;
  /**
   * An action left for the server — a row's, with its key, or a dialogue's, with none. Whatever the last one said goes:
   * a place holds one notice, so a submission clears what the list was showing and vice versa.
   */
  readonly starting: (rowKey?: string) => void;
  /** Report a settled outcome, in the region that ran it. */
  readonly report: (notice: PlacedNotice) => void;
  /**
   * Open and close the dialogues by their address (28 Sep 2026; `access-panel.ts`). The toolbar's
   * buttons open the invitation and the reminder; the list's first-use state and the reminder's *invite a colleague* open
   * the invitation; a member's row opens the reminder with them chosen. The close control and a sent form
   * close whichever is open. Each pushes an entry, as the console's dialogues do, so Back undoes the
   * last of them.
   */
  readonly openInvite: () => void;
  readonly openReminder: (person?: string) => void;
  /** A member's row opens the change of their role (task 289), the address carrying their membership. */
  readonly openRole: (membershipId: string) => void;
  /** A colleague's row opens their client choice (task 116.6), the address carrying their account. */
  readonly openClients: (accountId: string) => void;
  /** A firm's or a monitoring organization's row opens its request's review (tasks 119, 246), the relationship carried. */
  readonly openReview: (input: { readonly panel: ReviewPanel; readonly relationship: string }) => void;
  /** An act on the page's own relationship, or the access code, which is about none (tasks 119, 246). */
  readonly openAct: (panel: ActPanel) => void;
  /** One open report request opens the naming, or the end of a naming, with the request (task 247). */
  readonly openNaming: (input: { readonly panel: NamingPanel; readonly request: string }) => void;
  readonly closePanel: () => void;
}

/** The dialogues over a list that answer one request. */
type ReviewPanel = typeof ACCESS_PANEL.REVIEW | typeof ACCESS_PANEL.MONITOR_REVIEW;

/** The dialogues that need no identifier in the address. */
type ActPanel =
  | typeof ACCESS_PANEL.CODE
  | typeof ACCESS_PANEL.CHANGE
  | typeof ACCESS_PANEL.REVOKE
  | typeof ACCESS_PANEL.MONITOR_REVOKE;

/** The dialogues a monitor's report request opens (task 247). */
type NamingPanel = typeof ACCESS_PANEL.MONITOR_NAME | typeof ACCESS_PANEL.MONITOR_UNNAME;

const AccessContext = createContext<AccessContextValue | null>(null);

/**
 * The place's state, from anywhere inside it.
 *
 * Throws rather than returning `null` outside the provider: a cell rendered without it would
 * otherwise fail as an undefined property access somewhere further down, in a component that has
 * nothing to do with the mistake.
 */
export function useAccess(): AccessContextValue {
  const value = use(AccessContext);
  if (value === null) {
    throw new Error('useAccess must be used inside <AccessProvider>');
  }
  return value;
}

export function AccessProvider({ children }: { readonly children: ReactNode }) {
  const address = useSearchParams();
  const panel = readAccessPanel(address);
  const remindPerson = readRemindPerson(address);
  const rolePerson = readRolePerson(address);
  const clientsPerson = readClientsPerson(address);
  const relationship = readRelationship(address);
  const request = readRequest(address);
  const [state, dispatch] = useReducer(accessReducer, panel, (open) => ({
    ...INITIAL_ACCESS_STATE,
    panel: open,
  }));

  // **The address moved, so the state follows it — during render, not in an effect.** This is React's
  // "adjusting state when a prop changes": the dispatch re-runs this render before anything commits, so
  // no frame shows a dialogue open over a refusal an earlier attempt left. Comparing against the
  // state's own copy is what makes Back and Forward events too — a dispatch from a button alone
  // would miss them (`AccessState.panel`).
  if (state.panel !== panel) {
    dispatch(
      panel === null ? { type: ACCESS_EVENT.PANEL_CLOSED } : { type: ACCESS_EVENT.PANEL_OPENED, panel },
    );
  }

  // `dispatch` is stable across renders by React's own guarantee, so none of these needs a dependency
  // — where the setter versions had to list one each and would silently go stale if that list ever
  // fell behind the body.
  const ask = useCallback(
    (confirmation: Confirmation) => dispatch({ type: ACCESS_EVENT.CONFIRMATION_REQUESTED, confirmation }),
    [],
  );
  const dismiss = useCallback(() => dispatch({ type: ACCESS_EVENT.CONFIRMATION_DISMISSED }), []);
  const starting = useCallback(
    (rowKey?: string) => dispatch({ type: ACCESS_EVENT.ACTION_STARTED, rowKey: rowKey ?? null }),
    [],
  );
  const report = useCallback(
    (notice: PlacedNotice) => dispatch({ type: ACCESS_EVENT.ACTION_SETTLED, notice }),
    [],
  );
  // The address as it is at the press, read off `window` rather than off `useSearchParams()`: it is
  // the same value, and reading it here keeps every callback stable across every change of view.
  const openInvite = useCallback(() => showPanel({ panel: ACCESS_PANEL.INVITE }), []);
  const openReminder = useCallback(
    (person?: string) => showPanel({ panel: ACCESS_PANEL.REMIND, person: person ?? null }),
    [],
  );
  const openRole = useCallback(
    (membershipId: string) => showPanel({ panel: ACCESS_PANEL.ROLE, person: membershipId }),
    [],
  );
  const openClients = useCallback(
    (accountId: string) => showPanel({ panel: ACCESS_PANEL.CLIENTS, person: accountId }),
    [],
  );
  const openReview = useCallback<AccessContextValue['openReview']>((input) => showPanel(input), []);
  const openAct = useCallback((act: ActPanel) => showPanel({ panel: act }), []);
  const openNaming = useCallback<AccessContextValue['openNaming']>((input) => showPanel(input), []);
  const closePanel = useCallback(() => showPanel({ panel: null }), []);

  const value = useMemo<AccessContextValue>(
    () => ({
      ...state,
      remindPerson,
      rolePerson,
      clientsPerson,
      relationship,
      request,
      ask,
      dismiss,
      starting,
      report,
      openInvite,
      openReminder,
      openRole,
      openClients,
      openReview,
      openAct,
      openNaming,
      closePanel,
    }),
    [
      state,
      remindPerson,
      rolePerson,
      clientsPerson,
      relationship,
      request,
      ask,
      dismiss,
      starting,
      report,
      openInvite,
      openReminder,
      openRole,
      openClients,
      openReview,
      openAct,
      openNaming,
      closePanel,
    ],
  );

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

/**
 * A shallow move to the address with a dialogue opened or closed: Next's router follows
 * `history.pushState` and `useSearchParams` with it, and the server is not asked — nothing it reads
 * changed (`access-panel.ts`).
 */
function showPanel(input: {
  readonly panel: AccessPanel | null;
  readonly person?: string | null;
  readonly relationship?: string | null;
  readonly request?: string | null;
}): void {
  const { pathname, search } = window.location;
  const next = accessPanelHref({ pathname, search, ...input });
  // A sent form closes its dialogue, and the reader may have closed it while the send was in flight —
  // a second entry for the same address would make Back do nothing once.
  if (next === `${pathname}${search}`) return;
  window.history.pushState(null, '', next);
}

/** Whether this row's own controls should be inert — see `AccessState.pendingRowKey`. */
export function useRowBusy(row: AccessRow): boolean {
  const { pendingRowKey } = useAccess();
  return pendingRowKey === accessRowKey(row);
}
