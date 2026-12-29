import type {
  CalcLine,
  DisclosureValueResponse,
  DerivationInputWrite,
  DisclosureValueWrite,
  ProblemDocument,
  WriteCalcLineRequest,
} from '@easyesg/contracts';
import { SAVE_STATE, type SaveState } from '@easyesg/ui';
import { disclosureKey } from '@/lib/field-href';
import { SESSION_STANDING, endsSession, type SessionStanding } from '@/lib/session-standing';

/**
 * The wizard's draft-integrity state (task 35.2; UC-35, FR-37, FR-38, UX-34 … UX-37) — what is
 * unacknowledged, what has been sent, and whether the API can currently be reached — as one value
 * and the events that move it.
 *
 * **One reducer, because every event moves several of these at once.** A flush that succeeds
 * removes writes from the pending set, clears the in-flight snapshot, records what was committed,
 * and resets the budget flag; written as four setters those are four call sites that each have to
 * remember the other three. `access-state.ts` is the precedent and the root `CLAUDE.md` the rule.
 *
 * **A change is identified by the store's natural key and stamped with a sequence.** A flush
 * snapshots the sequence of every write it sends; on success a key is removed only if its sequence
 * still equals the one sent. That single rule is what makes editing a field while its previous
 * value is in flight safe — the newer edit survives the older acknowledgement and goes in the next
 * flush — with no lock on the input and no cancellation of the request in flight (NFR-38: input is
 * never blocked).
 *
 * **The indicator is derived, never stored.** UX-35's four states are a function of this value:
 * nothing pending and nothing set aside is *saved*; pending while offline is *queued*; pending after a
 * refusal, or anything set aside (task 218), is *failed*; pending past NFR-38's budget is *saving*; and pending inside the budget is still
 * *saved*, because UX-36 moves the indicator only when the budget is exceeded — a save that lands
 * in 80 ms never flickers through *saving*.
 *
 * **Whether a session is held is part of it since task 92**, beside `connection` and for the same reason:
 * both answer *can a write go now*. A write refused `401` ends the session, as does a navigation that asks
 * the session tier and hears the same; while it is ended nothing flushes, the organization switch counts
 * the queue as blocked (task 83.2), and the step's re-authentication dialogue is open. Resuming clears the
 * refusal with it, so what waited is sent in the next flush.
 *
 * Pure, and in its own module, so every transition is a unit spec — including the ones a browser
 * journey cannot reach without contriving the timing.
 */

/** Whether the browser believes it can reach the network — `navigator.onLine` and its two events. */
export const CONNECTION = { ONLINE: 'online', OFFLINE: 'offline' } as const;

export type Connection = (typeof CONNECTION)[keyof typeof CONNECTION];

/**
 * Why the last flush did not land. The two are not interchangeable: an unreachable API is retried
 * on its own, a refusal is retried only when something changes — the same request would be refused
 * again, and a period lock (FR-22) is the ordinary refusal here.
 */
export const FLUSH_FAILURE = { UNREACHABLE: 'unreachable', REFUSED: 'refused' } as const;

export type FlushFailure =
  | { readonly kind: typeof FLUSH_FAILURE.UNREACHABLE }
  | { readonly kind: typeof FLUSH_FAILURE.REFUSED; readonly problem: ProblemDocument };

/**
 * What the queue carries — a disclosure value, a value a derived figure is computed from (task 36.10), or one of
 * S-09's invoice lines (task 39.1).
 *
 * **One queue for all three, discriminated by shape rather than by a tag.** A derivation input has an
 * `inputKey` where a disclosure has an `elementKey`, and a line a `lineId`; they are disjoint by construction, so no
 * flag has to be kept true. What this buys is that everything the queue already guarantees —
 * FR-38's durable offline retry, UX-36's acknowledgement, the coalescing on a natural key — applies
 * to each without a second copy, and a field author never chooses a mechanism.
 */
export type QueuedWrite = DisclosureValueWrite | DerivationInputWrite | QueuedLine;

/**
 * One of S-09's invoice lines, written whole under the id its client chose (task 39.1; FR-38, FR-33;
 * `architecture.md` §12.5.6's task-39 row (2)) — **a third shape in the same queue**, because the row says a line
 * entered offline survives and is sent on reconnection like any field, and a second queue would be a second copy of
 * everything this one guarantees.
 *
 * **Coalesced on the line's id**: the api's `PUT` is idempotent on it (task 38.1), so the latest write for a line is
 * the only one worth sending, and a removal after an edit replaces the edit.
 */
export interface CalcLineWrite {
  readonly lineId: string;
  readonly line: WriteCalcLineRequest;
}

/** A line removed — `DELETE`, which answers alike whether or not the line was there, so a replay is safe. */
export interface CalcLineRemoval {
  readonly lineId: string;
  readonly removed: true;
}

export type QueuedLine = CalcLineWrite | CalcLineRemoval;

/** Is this queued write one of S-09's lines? Typed on what decides it, as `isDerivationInputWrite` is. */
export const isQueuedLine = <T extends object>(write: T): write is T & QueuedLine => 'lineId' in write;

/** Is this queued line a removal rather than a write? */
export const isLineRemoval = (line: QueuedLine): line is CalcLineRemoval => 'removed' in line;

/** A line as the api answered a flush (task 39.1): stored, or `null` where it was removed. */
export interface CommittedLine {
  readonly lineId: string;
  readonly stored: CalcLine | null;
}

/**
 * Why the api refused one write for its own sake, and what to call it (task 218; §12.5.6's task-218 row (a), (3)) — its
 * refusal worded in the reader's language, and, for an answer, its field and member named and the modules presenting
 * it, so the banner can lead to a field on a step that is not on screen. An input or a line is named by its own shape.
 */
export interface Refusal {
  readonly title?: string;
  readonly detail?: string;
  readonly label: string | null;
  readonly memberLabel: string | null;
  readonly modules: readonly string[];
}

/** A write the api refused, by the key it was queued under. */
export interface RefusedWrite {
  readonly key: string;
  readonly refusal: Refusal;
}

/**
 * A refused write set aside (task 218): kept on the device, never sent again, until the reporter changes its field —
 * which replaces it — or discards it. It survives a reload beside the queue.
 */
export interface SetAsideWrite {
  readonly key: string;
  readonly write: QueuedWrite;
  readonly refusal: Refusal;
}

/**
 * Is this queued write a derivation input? **The one place the two shapes are told apart**, so a
 * reader never repeats the discriminating property and the union never grows a third answer by
 * accident.
 *
 * Typed on the narrowest thing that decides it rather than on `QueuedWrite`, so `writeKey` and the
 * specs can pass the fields the key actually reads without constructing a whole write.
 */
export const isDerivationInputWrite = <T extends object>(
  write: T,
): write is T & DerivationInputWrite => 'inputKey' in write;

export interface PendingWrite {
  readonly key: string;
  readonly write: QueuedWrite;
  /** Monotonic within this state. A flush compares it to decide whether an acknowledgement still applies. */
  readonly sequence: number;
}

export interface AutosaveState {
  /** Everything not yet acknowledged — dirty or in flight — by natural key. */
  readonly pending: Readonly<Record<string, PendingWrite>>;
  /** The sequence of each key in the flush currently on the wire, or `null` between flushes. */
  readonly inFlight: Readonly<Record<string, number>> | null;
  readonly connection: Connection;
  readonly failure: FlushFailure | null;
  /** Whether the api will accept a write from this browser — ended by a `401`, held again by signing in (task 92). */
  readonly session: SessionStanding;
  /** NFR-38's 250 ms has passed with something still unacknowledged (UX-36). */
  readonly budgetExceeded: boolean;
  /** What the API acknowledged since the step was read — overlays the server-rendered field. */
  readonly committed: Readonly<Record<string, DisclosureValueResponse>>;
  /**
   * S-09's lines the API acknowledged since the screen was read, by line id — `null` for a removal (task 39.1). Its own
   * record because a line's answer is a line, not a disclosure; it overlays the server-rendered list as `committed`
   * overlays a field.
   */
  readonly committedLines: Readonly<Record<string, CalcLine | null>>;
  /**
   * The derivation inputs the API acknowledged since the step was read, by input key — `null` for one emptied (task
   * 254). Its own record because an input's answer has no server-computed part, so what was sent is what is stored; it
   * overlays the step's served inputs for the live verdicts, as `committed` overlays a field, so an input's finding
   * does not return the moment its answer is acknowledged.
   */
  readonly committedInputs: Readonly<Record<string, string | null>>;
  /**
   * What the api refused for its own sake, set aside by key (task 218): sent no more, and not counted as unsynced — it
   * is not on its way — but read as *failed* until each is changed or discarded.
   */
  readonly setAside: Readonly<Record<string, SetAsideWrite>>;
  /** The durable queue has been read into `pending`; until then nothing may be written back to it. */
  readonly hydrated: boolean;
  readonly nextSequence: number;
}

/**
 * The events, named for what happened rather than the field they write (the reducer rule). A
 * setter-shaped event would be the `useState`s again in a reducer's clothes.
 */
export const AUTOSAVE_EVENT = {
  /** A field lost focus (or a choice was made) with a value different from what it held. */
  CHANGED: 'changed',
  /** The durable queue was read at mount, and these were waiting in it (FR-38). */
  RESTORED: 'restored',
  /** A flush left for the API carrying exactly these sequences. */
  FLUSH_STARTED: 'flush_started',
  /** The API acknowledged the flush after a durable commit (NFR-56). */
  FLUSH_SUCCEEDED: 'flush_succeeded',
  /** The flush did not land, and the retries the transport owns are exhausted. */
  FLUSH_FAILED: 'flush_failed',
  /** `navigator.onLine` changed. */
  CONNECTION_CHANGED: 'connection_changed',
  /** NFR-38's budget elapsed while something was still pending. */
  BUDGET_ELAPSED: 'budget_elapsed',
  /** The reader, or the backoff timer, asked for another attempt after a failure. */
  RETRY_REQUESTED: 'retry_requested',
  /** A navigation asked the session tier and heard the session has ended (task 92). */
  SESSION_ENDED: 'session_ended',
  /** The reader signed in again over the step, as the account the queue belongs to (task 92). */
  SESSION_RESUMED: 'session_resumed',
  /** The reader let a set-aside write go (task 218). */
  DISCARDED: 'discarded',
  /** A row of a list was removed, and the api answered what it cleared (task 313). */
  ROW_REMOVED: 'row_removed',
} as const;

export type AutosaveEvent =
  | { readonly type: typeof AUTOSAVE_EVENT.CHANGED; readonly write: QueuedWrite }
  | {
      readonly type: typeof AUTOSAVE_EVENT.RESTORED;
      readonly writes: readonly QueuedWrite[];
      /** What was set aside when the page last held it (task 218). */
      readonly setAside: readonly SetAsideWrite[];
    }
  | { readonly type: typeof AUTOSAVE_EVENT.FLUSH_STARTED; readonly sent: Readonly<Record<string, number>> }
  | {
      readonly type: typeof AUTOSAVE_EVENT.FLUSH_SUCCEEDED;
      /** What the api stored, and since task 254 each computed figure the flush moved, as now stored. */
      readonly committed: readonly DisclosureValueResponse[];
      /** The lines the flush carried, as the api answered each (task 39.1). */
      readonly lines: readonly CommittedLine[];
      /** What the api refused for its own sake, the rest having been stored (task 218). */
      readonly refused: readonly RefusedWrite[];
    }
  | { readonly type: typeof AUTOSAVE_EVENT.FLUSH_FAILED; readonly failure: FlushFailure }
  | { readonly type: typeof AUTOSAVE_EVENT.CONNECTION_CHANGED; readonly connection: Connection }
  | { readonly type: typeof AUTOSAVE_EVENT.BUDGET_ELAPSED }
  | { readonly type: typeof AUTOSAVE_EVENT.RETRY_REQUESTED }
  | { readonly type: typeof AUTOSAVE_EVENT.SESSION_ENDED }
  | { readonly type: typeof AUTOSAVE_EVENT.SESSION_RESUMED }
  | { readonly type: typeof AUTOSAVE_EVENT.DISCARDED; readonly key: string }
  | {
      readonly type: typeof AUTOSAVE_EVENT.ROW_REMOVED;
      /** The row's answers as the api cleared them, and the figures it worked out again without them. */
      readonly committed: readonly DisclosureValueResponse[];
      /** The row's own questions, whose refused answers go with it. */
      readonly keys: readonly string[];
    };

/** NFR-38: the acknowledgement budget. Past it the indicator moves to *saving* (UX-36). */
export const ACKNOWLEDGEMENT_BUDGET_MS = 250;

/**
 * The write queue's key: a disclosure's natural key (`disclosureKey`, §7.3), so a value addressed here is the row the
 * api upserts — and a derivation input's and a calculator line's in spaces of their own.
 */
export const writeKey = (
  write:
    | { readonly elementKey: string; readonly dimensionKey?: string; readonly ordinal?: number }
    | { readonly inputKey: string }
    | { readonly lineId: string },
): string =>
  // A line is keyed by the id its client chose (task 39.1) — `line` and one segment, so it can meet neither space below.
  'lineId' in write
    ? `line\u0000${write.lineId}`
    : // `'inputKey' in write` rather than the guard beside it, because a guard returning an intersection
      // narrows the true branch and not the false one — and the false branch is where the three parts of
      // the disclosure key are read.
      'inputKey' in write
    ? // Two segments where a disclosure has three, so the two spaces cannot collide however an
      // element is named — a derivation input is keyed by report and key alone (§7.3), having no
      // dimension to vary along and no ordinal to repeat at.
      `input\u0000${write.inputKey}`
    : disclosureKey(write);

export const initialAutosaveState = (input: { readonly online: boolean }): AutosaveState => ({
  pending: {},
  inFlight: null,
  connection: input.online ? CONNECTION.ONLINE : CONNECTION.OFFLINE,
  failure: null,
  session: SESSION_STANDING.HELD,
  budgetExceeded: false,
  committed: {},
  committedLines: {},
  committedInputs: {},
  setAside: {},
  hydrated: false,
  nextSequence: 1,
});

const withWrites = (
  state: AutosaveState,
  writes: readonly QueuedWrite[],
): Pick<AutosaveState, 'pending' | 'nextSequence'> => {
  const pending = { ...state.pending };
  let sequence = state.nextSequence;
  for (const write of writes) {
    const key = writeKey(write);
    pending[key] = { key, write, sequence };
    sequence += 1;
  }
  return { pending, nextSequence: sequence };
};

export function autosaveReducer(state: AutosaveState, event: AutosaveEvent): AutosaveState {
  switch (event.type) {
    case AUTOSAVE_EVENT.CHANGED: {
      // A newer sequence than anything in flight, so an acknowledgement of the older value cannot
      // remove this one. The failure is kept: a refusal stands until a flush succeeds.
      // **A change to a set-aside field replaces what was refused** (task 218): it is the reporter's answer to the
      // refusal, so the old value leaves the set and the new one is sent.
      const key = writeKey(event.write);
      return { ...state, ...withWrites(state, [event.write]), setAside: without(state.setAside, key) };
    }

    case AUTOSAVE_EVENT.RESTORED: {
      // What the durable queue held is older than anything changed since mount, so a key already
      // pending keeps its newer value and the restored one is dropped.
      const fresh = event.writes.filter((write) => !(writeKey(write) in state.pending));
      // A set-aside write a change since mount has already replaced stays replaced.
      const setAside = { ...state.setAside };
      for (const item of event.setAside) {
        if (!(item.key in state.pending) && !(item.key in setAside)) setAside[item.key] = item;
      }
      return { ...state, ...withWrites(state, fresh), setAside, hydrated: true };
    }

    case AUTOSAVE_EVENT.FLUSH_STARTED:
      return { ...state, inFlight: event.sent, failure: null };

    case AUTOSAVE_EVENT.FLUSH_SUCCEEDED: {
      const sent = state.inFlight ?? {};
      const refusals = new Map(event.refused.map((refused) => [refused.key, refused.refusal]));
      const pending: Record<string, PendingWrite> = {};
      const setAside = { ...state.setAside };
      const acknowledgedInputs: Record<string, string | null> = {};
      for (const [key, write] of Object.entries(state.pending)) {
        // Acknowledged only if nothing newer was written for this key while the flush was out.
        if (sent[key] !== write.sequence) {
          pending[key] = write;
          continue;
        }
        // **Refused for its own sake: set aside rather than acknowledged** (task 218) — kept with its reason and sent
        // no more, so it holds nothing else back. A newer edit made while it was out is pending above, and stands.
        const refusal = refusals.get(key);
        if (refusal !== undefined) setAside[key] = { key, write: write.write, refusal };
        // An input acknowledged is held as sent (task 254): the api answers no row for it, having nothing to settle.
        else if (isDerivationInputWrite(write.write)) acknowledgedInputs[write.write.inputKey] = write.write.valueNumeric ?? null;
      }
      const committed = { ...state.committed };
      for (const value of event.committed) committed[writeKey(value)] = value;
      // The same object where the flush carried no line, so a reader keyed on it hears only an acknowledgement of lines.
      const committedLines =
        event.lines.length === 0
          ? state.committedLines
          : { ...state.committedLines, ...Object.fromEntries(event.lines.map((line) => [line.lineId, line.stored])) };
      // The same object where the flush acknowledged no input, as `committedLines` above.
      const committedInputs =
        Object.keys(acknowledgedInputs).length === 0 ? state.committedInputs : { ...state.committedInputs, ...acknowledgedInputs };
      const settled = Object.keys(pending).length === 0;
      return {
        ...state,
        pending,
        inFlight: null,
        failure: null,
        committed,
        committedLines,
        committedInputs,
        setAside,
        // The budget restarts for whatever is still pending — it measures the wait for *an*
        // acknowledgement, and one just arrived.
        budgetExceeded: settled ? false : state.budgetExceeded,
      };
    }

    case AUTOSAVE_EVENT.FLUSH_FAILED:
      return {
        ...state,
        inFlight: null,
        failure: event.failure,
        // A `401` is not a refusal of the values but of the session: UX-38's signal, the pass-through's
        // `authentication-required` or the api's `session-expired` alike.
        session:
          event.failure.kind === FLUSH_FAILURE.REFUSED && endsSession(event.failure.problem.status)
            ? SESSION_STANDING.ENDED
            : state.session,
      };

    case AUTOSAVE_EVENT.CONNECTION_CHANGED:
      return state.connection === event.connection
        ? state
        : {
            ...state,
            connection: event.connection,
            // Coming back online is a new attempt, not a continuation of the old failure.
            failure: event.connection === CONNECTION.ONLINE ? null : state.failure,
          };

    case AUTOSAVE_EVENT.BUDGET_ELAPSED:
      return hasUnsynced(state) ? { ...state, budgetExceeded: true } : state;

    case AUTOSAVE_EVENT.RETRY_REQUESTED:
      return state.failure === null ? state : { ...state, failure: null };

    case AUTOSAVE_EVENT.SESSION_ENDED:
      return state.session === SESSION_STANDING.ENDED ? state : { ...state, session: SESSION_STANDING.ENDED };

    case AUTOSAVE_EVENT.SESSION_RESUMED:
      // The refusal was the session's, so it goes with it: what waited leaves in the next flush.
      return { ...state, session: SESSION_STANDING.HELD, failure: null };

    case AUTOSAVE_EVENT.DISCARDED:
      // The field shows what is stored, which is what the reporter chose to keep.
      return event.key in state.setAside ? { ...state, setAside: without(state.setAside, event.key) } : state;

    case AUTOSAVE_EVENT.ROW_REMOVED:
      // A removal is no flush: it was sent once the queue was empty, so what is pending now was typed since and keeps
      // its own answer to wait for.
      return {
        ...state,
        committed: {
          ...state.committed,
          ...Object.fromEntries(event.committed.map((value) => [writeKey(value), value] as const)),
        },
        setAside: event.keys.reduce((kept, key) => without(kept, key), state.setAside),
      };

    default:
      return state;
  }
}

/** The record without one key — the same object where it was not there, so a reader keyed on it hears nothing. */
function without<T>(record: Readonly<Record<string, T>>, key: string): Readonly<Record<string, T>> {
  if (!(key in record)) return record;
  const { [key]: _gone, ...rest } = record;
  return rest;
}

/**
 * The answer a field shows and the api has not acknowledged (task 292): the write on its way, or the one a refusal set
 * aside, whose words are still in the control. `undefined` where the stored answer is what the field shows.
 */
export function unacknowledgedAnswer(state: AutosaveState, key: string): DisclosureValueWrite | undefined {
  const write = state.pending[key]?.write ?? state.setAside[key]?.write;
  return write === undefined || isQueuedLine(write) || isDerivationInputWrite(write) ? undefined : write;
}

/** Whether anything is set aside — what keeps the indicator at *failed* once the rest has landed (task 218). */
export const hasSetAside = (state: AutosaveState): boolean => Object.keys(state.setAside).length > 0;

export const hasUnsynced = (state: AutosaveState): boolean =>
  Object.keys(state.pending).length > 0;

export const unsyncedCount = (state: AutosaveState): number => Object.keys(state.pending).length;

/**
 * Whether everything the step holds has been acknowledged (task 301) — nothing unsent, **and the durable queue read**:
 * until then nothing leaves and what an earlier step left is not yet known, so an empty pending set says nothing.
 */
export const isSettled = (state: AutosaveState): boolean => state.hydrated && !hasUnsynced(state);

/** Whether a flush may leave now: something to send, nothing on the wire, a network and a session to send it on, and no standing refusal. */
export const canFlush = (state: AutosaveState): boolean =>
  hasUnsynced(state) &&
  state.inFlight === null &&
  state.connection === CONNECTION.ONLINE &&
  state.session === SESSION_STANDING.HELD &&
  state.failure === null;

/**
 * Whether what is unsent is **stuck** rather than on its way (task 83.2): offline, or a standing failure.
 * The organization switch waits for answers that are merely going, and asks the reader (UX-37) about
 * answers that cannot — so the difference between the two is this predicate, not a timer.
 */
export const flushIsBlocked = (state: AutosaveState): boolean =>
  state.connection === CONNECTION.OFFLINE ||
  state.failure !== null ||
  state.session === SESSION_STANDING.ENDED;

/** The dirty writes, in sequence order, for the next flush — and the sequences to remember. */
export const flushSnapshot = (
  state: AutosaveState,
): { readonly writes: readonly QueuedWrite[]; readonly sent: Readonly<Record<string, number>> } => {
  const ordered = Object.values(state.pending).sort((a, b) => a.sequence - b.sequence);
  const sent: Record<string, number> = {};
  for (const item of ordered) sent[item.key] = item.sequence;
  return { writes: ordered.map((item) => item.write), sent };
};

/** UX-35's four states, derived (see the module docblock for the order and the reason). */
export function saveStateOf(state: AutosaveState): SaveState {
  // **A set-aside write is not saved** (task 218; §12.5.6's task-218 row (3)): the rest may have landed, and the
  // indicator still says *failed* until each refused one is changed or discarded — which is what lets the api store
  // the rest without the indicator ever saying *saved* over a step that is not.
  if (!hasUnsynced(state)) return hasSetAside(state) ? SAVE_STATE.FAILED : SAVE_STATE.SAVED;
  if (state.connection === CONNECTION.OFFLINE) return SAVE_STATE.QUEUED;
  if (hasSetAside(state)) return SAVE_STATE.FAILED;
  // An ended session holds a flush as surely as a refusal does, and must never read as on its way.
  if (state.failure !== null || state.session === SESSION_STANDING.ENDED) return SAVE_STATE.FAILED;
  if (state.budgetExceeded) return SAVE_STATE.SAVING;
  return SAVE_STATE.SAVED;
}

/**
 * One field's sync state — §4.10's per-field `synced | queued | failed` marker — from the same
 * value the shell's indicator derives from, so the two cannot disagree about whether a field is
 * waiting. Unlike the shell's state, a pending field is *saving* from the moment it is dirty: the
 * marker is the field's own truth, not a budgeted announcement (UX-36 governs the shell's
 * transition, not the field's).
 */
export function syncStateOf(state: AutosaveState, key: string): SaveState {
  // A field whose write was set aside is the one place the refusal belongs (task 218).
  if (key in state.setAside) return SAVE_STATE.FAILED;
  if (!(key in state.pending)) return SAVE_STATE.SAVED;
  if (state.connection === CONNECTION.OFFLINE) return SAVE_STATE.QUEUED;
  if (state.failure !== null || state.session === SESSION_STANDING.ENDED) return SAVE_STATE.FAILED;
  return SAVE_STATE.SAVING;
}
