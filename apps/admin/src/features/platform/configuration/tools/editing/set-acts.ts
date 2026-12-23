import type { ApiFailure } from '@easyesg/contracts';
import { toggled } from './toggled';

/**
 * What an operator may do to a set as a whole, and where doing it has got to (task 295; `architecture.md` §12.5.6's
 * task-295 row (2), (5)). Beside the rows' own reducer rather than in it: these are what the screen says about an act —
 * the question before it, the answer after it, and whether the empty fields are being pointed out — and how its table
 * stands, and none of them is part of what is saved.
 *
 * **Which rows and groups are open and the word they are searched by are here too**, because an act moves them: one held
 * back opens the rows that lack something, and undoes the word and the folds, which would otherwise hide the very field
 * the operator is sent to.
 */
export const SET_ACT = {
  SAVE: 'save',
  PUBLISH: 'publish',
  DISCARD: 'discard',
  REVERT: 'revert',
} as const;

export type SetAct = (typeof SET_ACT)[keyof typeof SET_ACT];

/** The acts that take something back, which the foot of a set offers beside the ones that send it on. */
export type WayBack = typeof SET_ACT.DISCARD | typeof SET_ACT.REVERT;

/** What a set goes out as. A family with no windows states none. */
export interface RuleSetContent {
  readonly payload: Record<string, unknown>;
  readonly validFrom: string | null;
  readonly validTo: string | null;
}

/**
 * An act that is asked about first, **with what it will send** (task 296): the dialogue's number is of this content, so
 * confirming sends this and not whatever the set holds by then.
 */
export type AskedAct =
  | { readonly act: typeof SET_ACT.PUBLISH; readonly content: RuleSetContent }
  | { readonly act: typeof SET_ACT.DISCARD; readonly draftedAt: number }
  | { readonly act: typeof SET_ACT.REVERT; readonly revision: number };

export const SET_NOTICE = { DONE: 'done', REFUSED: 'refused' } as const;

export type SetNotice =
  | { readonly kind: typeof SET_NOTICE.DONE; readonly act: SetAct; readonly revision: number }
  | { readonly kind: typeof SET_NOTICE.REFUSED; readonly act: SetAct; readonly failure: ApiFailure };

export interface SetActsState {
  readonly asked: AskedAct | null;
  /** The act last held back by what the set still lacks: its faults are shown until one goes through. */
  readonly heldBack: typeof SET_ACT.SAVE | typeof SET_ACT.PUBLISH | null;
  readonly notice: SetNotice | null;
  /** The rows standing open, by name. */
  readonly opened: ReadonlySet<string>;
  /** The groups the reader turned, and to which way; one not here stands as its table has it. */
  readonly folds: ReadonlyMap<string, boolean>;
  /** What the table is searched by. */
  readonly word: string;
}

const NOTHING_HIDDEN = { folds: new Map<string, boolean>(), word: '' } as const;

export const NO_ACT: SetActsState = { asked: null, heldBack: null, notice: null, opened: new Set(), ...NOTHING_HIDDEN };

export const SET_ACT_EVENT = {
  ASKED: 'asked',
  WITHDRAWN: 'withdrawn',
  HELD_BACK: 'held-back',
  SENT: 'sent',
  ANSWERED: 'answered',
  DISMISSED: 'dismissed',
  ROW_TOGGLED: 'row-toggled',
  /** A row joined the table, and is where the operator goes next. */
  ROW_JOINED: 'row-joined',
  GROUP_TURNED: 'group-turned',
  SEARCHED: 'searched',
} as const;

export type SetActEvent =
  | { readonly type: typeof SET_ACT_EVENT.ASKED; readonly asked: AskedAct }
  | { readonly type: typeof SET_ACT_EVENT.WITHDRAWN }
  | {
      readonly type: typeof SET_ACT_EVENT.HELD_BACK;
      readonly act: typeof SET_ACT.SAVE | typeof SET_ACT.PUBLISH;
      /** The rows whose missing fields are inside them. */
      readonly rows: readonly string[];
    }
  | { readonly type: typeof SET_ACT_EVENT.SENT }
  | { readonly type: typeof SET_ACT_EVENT.ANSWERED; readonly notice: SetNotice }
  | { readonly type: typeof SET_ACT_EVENT.DISMISSED }
  | { readonly type: typeof SET_ACT_EVENT.ROW_TOGGLED | typeof SET_ACT_EVENT.ROW_JOINED; readonly id: string }
  | { readonly type: typeof SET_ACT_EVENT.GROUP_TURNED; readonly key: string; readonly open: boolean }
  | { readonly type: typeof SET_ACT_EVENT.SEARCHED; readonly word: string };

export function setActsReducer(state: SetActsState, event: SetActEvent): SetActsState {
  switch (event.type) {
    case SET_ACT_EVENT.ASKED:
      return { ...state, asked: event.asked, notice: null };
    case SET_ACT_EVENT.WITHDRAWN:
      return { ...state, asked: null };
    case SET_ACT_EVENT.HELD_BACK:
      return {
        ...NOTHING_HIDDEN,
        asked: null,
        heldBack: event.act,
        notice: null,
        opened: new Set([...state.opened, ...event.rows]),
      };
    case SET_ACT_EVENT.SENT:
      // The question stays open while its answer is on the way: closed first, a refusal would come from nowhere.
      return { ...state, heldBack: null, notice: null };
    case SET_ACT_EVENT.ANSWERED:
      return { ...state, asked: null, heldBack: null, notice: event.notice };
    case SET_ACT_EVENT.DISMISSED:
      return { ...state, notice: null };
    case SET_ACT_EVENT.ROW_TOGGLED:
      return { ...state, opened: toggled(state.opened, event.id) };
    case SET_ACT_EVENT.ROW_JOINED:
      return { ...state, ...NOTHING_HIDDEN, opened: new Set([...state.opened, event.id]) };
    case SET_ACT_EVENT.GROUP_TURNED:
      return { ...state, folds: new Map([...state.folds, [event.key, event.open]]) };
    case SET_ACT_EVENT.SEARCHED:
      return { ...state, word: event.word };
  }
}
