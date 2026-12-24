import type { RuleFamilySet } from '@easyesg/contracts';
import type { Item } from './edited-rows';

/**
 * One set of A-05 while an operator edits it (task 295; FR-71 … FR-74; `architecture.md` §12.5.6's task-295 row (2)) —
 * the emission factors, the thresholds and the verification rules alike, which differ in what a row is and in nothing
 * else here.
 *
 * **One reducer, because one event moves several of these**: a save answered settles what counts as saved *and* the
 * moment the next save is judged by; a reading that arrives replaces what is edited, what is saved and what was read
 * together. As separate states each handler would have to remember the rest.
 *
 * **`read` is what the operator read** — the revisions in force and when the draft was last saved — and goes with every
 * save and publication, so a colleague's work in between is refused rather than overwritten.
 *
 * **A reading that arrives while something is unsaved is not taken**: it would replace what is being typed. It is taken
 * the moment nothing is unsaved, and a save against the older one is the api's to refuse.
 */
export interface SetRead {
  readonly revisions: readonly number[];
  readonly draftedAt: number | null;
}

/** What is edited: the set's own fields, and its rows. */
export interface WorkingSet<T, H> {
  readonly header: H;
  readonly items: readonly Item<T>[];
}

export interface SetEditorState<T, H> {
  readonly reading: RuleFamilySet;
  /** `null` between an act that changed what is in force and the reading that shows it. */
  readonly read: SetRead | null;
  /** What the store holds to edit, or `null` where nothing is started — a factor set with no draft. */
  readonly opened: WorkingSet<T, H> | null;
  readonly working: WorkingSet<T, H> | null;
}

export const SET_EVENT = {
  /** The console's reading arrived, or arrived again. */
  READ: 'read',
  /** A revision was started from one in force, and is nowhere but here until it is saved. */
  STARTED: 'started',
  HEADER_CHANGED: 'header-changed',
  ROW_CHANGED: 'row-changed',
  /** A row joined: a new one, or one taken out and put back under the name it had. */
  ROW_ADDED: 'row-added',
  ROW_REMOVED: 'row-removed',
  UNDONE: 'undone',
  SAVED: 'saved',
  /** A publication, a revert or a draft given up: what was edited is settled, and the next reading says what is. */
  SETTLED: 'settled',
} as const;

export type SetEvent<T, H> =
  | { readonly type: typeof SET_EVENT.READ; readonly reading: RuleFamilySet; readonly opened: WorkingSet<T, H> | null }
  | { readonly type: typeof SET_EVENT.STARTED; readonly working: WorkingSet<T, H> }
  | { readonly type: typeof SET_EVENT.HEADER_CHANGED; readonly header: H }
  | { readonly type: typeof SET_EVENT.ROW_CHANGED | typeof SET_EVENT.ROW_ADDED; readonly item: Item<T> }
  | { readonly type: typeof SET_EVENT.ROW_REMOVED; readonly id: string }
  | { readonly type: typeof SET_EVENT.UNDONE }
  | { readonly type: typeof SET_EVENT.SAVED; readonly saved: WorkingSet<T, H>; readonly draftedAt: number }
  | { readonly type: typeof SET_EVENT.SETTLED };

export const readOf = (set: RuleFamilySet): SetRead => ({
  revisions: set.revisions.map((revision) => revision.revision),
  draftedAt: set.draft?.draftedAt ?? null,
});

/**
 * What the api is asked to judge an act by: the reading the work on the screen was edited from, never the latest one
 * received — a colleague's revision that arrived while something was unsaved is exactly what the api has to see was not
 * read. Empty only between an act and the reading that follows it, when there is nothing to send.
 */
export const readSent = <T, H>({ read }: Pick<SetEditorState<T, H>, 'read'>): { revisions: number[]; draftedAt: number | null } => ({
  revisions: [...(read?.revisions ?? [])],
  draftedAt: read?.draftedAt ?? null,
});

const sameRead = (a: SetRead | null, b: SetRead): boolean =>
  a !== null &&
  a.draftedAt === b.draftedAt &&
  a.revisions.length === b.revisions.length &&
  a.revisions.every((revision, index) => revision === b.revisions[index]);

export const openSet = <T, H>(input: {
  readonly reading: RuleFamilySet;
  readonly opened: WorkingSet<T, H> | null;
}): SetEditorState<T, H> => ({ ...input, read: readOf(input.reading), working: input.opened });

/** By name, whatever order the rows came in: one taken out and put back stands last, and is where it was in the table. */
const contentOf = <T, H>({ header, items }: WorkingSet<T, H>): string =>
  JSON.stringify([header, [...items].sort((a, b) => (a.id < b.id ? -1 : 1))]);

/** Whether leaving now would lose something. Compared by content, so a change typed back is nothing to lose. */
export function isUnsaved<T, H>(state: Pick<SetEditorState<T, H>, 'opened' | 'working'>): boolean {
  if (state.working === null || state.working === state.opened) return false;
  return state.opened === null || contentOf(state.working) !== contentOf(state.opened);
}

/** Whether a reading that arrived has anything to say to this editor, and may be let in. */
export const admitsReading = <T, H>(state: SetEditorState<T, H>, reading: RuleFamilySet): boolean =>
  reading !== state.reading && (state.read === null || sameRead(state.read, readOf(reading)) || !isUnsaved(state));

const withItems = <T, H>(state: SetEditorState<T, H>, change: (items: readonly Item<T>[]) => readonly Item<T>[]) =>
  state.working === null ? state : { ...state, working: { ...state.working, items: change(state.working.items) } };

export function setEditorReducer<T, H>(state: SetEditorState<T, H>, event: SetEvent<T, H>): SetEditorState<T, H> {
  switch (event.type) {
    case SET_EVENT.READ:
      // The same reading again keeps what is on the screen, which is the same work under the names its rows already have.
      return sameRead(state.read, readOf(event.reading))
        ? { ...state, reading: event.reading }
        : openSet({ reading: event.reading, opened: event.opened });
    case SET_EVENT.STARTED:
      return { ...state, working: event.working };
    case SET_EVENT.HEADER_CHANGED:
      return state.working === null ? state : { ...state, working: { ...state.working, header: event.header } };
    case SET_EVENT.ROW_CHANGED:
      return withItems(state, (items) => items.map((item) => (item.id === event.item.id ? event.item : item)));
    case SET_EVENT.ROW_ADDED:
      return withItems(state, (items) => [...items.filter((item) => item.id !== event.item.id), event.item]);
    case SET_EVENT.ROW_REMOVED:
      return withItems(state, (items) => items.filter((item) => item.id !== event.id));
    case SET_EVENT.UNDONE:
      return { ...state, working: state.opened };
    case SET_EVENT.SAVED:
      // What was sent is what is saved; anything typed since is still unsaved, and says so.
      return { ...state, opened: event.saved, read: { revisions: state.read?.revisions ?? [], draftedAt: event.draftedAt } };
    case SET_EVENT.SETTLED:
      // What was edited stays on the screen for the moment the next reading takes, with nothing of it left to save.
      return { ...state, read: null, opened: state.working };
  }
}
