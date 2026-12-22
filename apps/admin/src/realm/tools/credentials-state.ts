import type { AdminEnrolment, ApiFailure } from '@easyesg/contracts';
import { CREDENTIALS_ARRIVAL, type CredentialsArrival } from './credentials-arrival';

/**
 * A-19's interaction state (tasks 151, 294) — which card is open and at which step, whether its write is running, and what
 * the last one said, as one value and the events that move it.
 *
 * **On S-28's shape since task 294** (`apps/web`'s `credentials-state.ts`; `design_spec.md` §5.2 A-19): each credential
 * rests as a card with one act, and one card opens at a time. Held as one discriminated value, *two cards open at once*
 * is unrepresentable — which is what lets each opened card ask for the current password itself without the screen asking
 * for it twice. Opening another card leaves an enrolment under way: the api keeps the staged secret unused, the
 * authenticator in force is untouched, and starting again costs one password.
 *
 * **Where it departs from S-28's, and why.**
 *
 * - **The enrolling step keeps the current password.** The confirmation carries it as well as the code (`architecture.md`
 *   §12.5.6's task-144 row), so a stolen session alone never completes one, and the reader typed it one step earlier. It
 *   lives in this stage and in nothing else, so leaving the stage — a success, a cancel, another card — is what drops it.
 * - **A notice names its place**, so one that outlives its card's form is drawn in the card it speaks for, and the arrival
 *   notice above them all (`noticeSection`).
 * - **The screen can be born with a notice**: A-01's recovery sign-in lands here with one. It stays while cards open and
 *   close, since it says what to do in them, and goes when the first write begins.
 * - **A card that closed says so**, because its trigger is drawn only at rest: `returnTo` is where focus goes back to.
 *
 * **Pure, and in its own module** (`pure-logic-leaves-the-component`): every transition is a unit spec, including the ones
 * a browser journey reaches only by contriving the timing.
 */

/** The screen's three cards. */
export const CREDENTIALS_SECTION = {
  PASSWORD: 'password',
  FACTOR: 'factor',
  RECOVERY_CODES: 'recovery-codes',
} as const;

export type CredentialsSection = (typeof CREDENTIALS_SECTION)[keyof typeof CREDENTIALS_SECTION];

/** Which card is open, and at which step. Exclusive by construction. */
export const CREDENTIALS_STAGE = {
  /** Every card at rest. */
  IDLE: 'idle',
  CHANGING_PASSWORD: 'changing_password',
  /** The second factor's card, asking for the current password before a secret is staged. */
  BEGINNING_ENROLMENT: 'beginning_enrolment',
  /** The staged secret is on screen, awaiting its first code. */
  ENROLLING: 'enrolling',
  /** The recovery codes' card, asking for the current password before a set is issued. */
  ISSUING_CODES: 'issuing_codes',
  /** A set just issued, shown this once until the reader puts it away (UC-212). */
  SHOWING_CODES: 'showing_codes',
} as const;

export type CredentialsStage =
  | { readonly kind: typeof CREDENTIALS_STAGE.IDLE }
  | { readonly kind: typeof CREDENTIALS_STAGE.CHANGING_PASSWORD }
  | { readonly kind: typeof CREDENTIALS_STAGE.BEGINNING_ENROLMENT }
  | {
      readonly kind: typeof CREDENTIALS_STAGE.ENROLLING;
      readonly offer: AdminEnrolment;
      readonly password: string;
    }
  | { readonly kind: typeof CREDENTIALS_STAGE.ISSUING_CODES }
  | { readonly kind: typeof CREDENTIALS_STAGE.SHOWING_CODES; readonly codes: readonly string[] };

/** A stage a card's trigger opens. The other two are reached only by an answer, so no trigger can name them. */
export type OpenableStage =
  | typeof CREDENTIALS_STAGE.CHANGING_PASSWORD
  | typeof CREDENTIALS_STAGE.BEGINNING_ENROLMENT
  | typeof CREDENTIALS_STAGE.ISSUING_CODES;

export const CREDENTIALS_NOTICE = {
  /** A-01's recovery sign-in sent the operator here (task 151). Drawn above the cards. */
  RECOVERED: 'recovered',
  PASSWORD_CHANGED: 'password_changed',
  FACTOR_REPLACED: 'factor_replaced',
  REFUSED: 'refused',
} as const;

export type CredentialsNotice =
  | { readonly kind: typeof CREDENTIALS_NOTICE.RECOVERED }
  | {
      readonly kind: typeof CREDENTIALS_NOTICE.PASSWORD_CHANGED;
      readonly otherSessionsTerminated: number;
    }
  | { readonly kind: typeof CREDENTIALS_NOTICE.FACTOR_REPLACED }
  | {
      readonly kind: typeof CREDENTIALS_NOTICE.REFUSED;
      readonly section: CredentialsSection;
      readonly failure: ApiFailure;
    };

export interface CredentialsState {
  readonly stage: CredentialsStage;
  /** The open card's write is running. Only an open card writes, so which one it is needs no saying. */
  readonly pending: boolean;
  readonly notice: CredentialsNotice | null;
  /** The card that has just closed, whose trigger takes the focus its form held; `null` otherwise. */
  readonly returnTo: CredentialsSection | null;
}

export const CREDENTIALS_EVENT = {
  OPENED: 'opened',
  DISMISSED: 'dismissed',
  ACTION_STARTED: 'action_started',
  ACTION_REFUSED: 'action_refused',
  PASSWORD_CHANGED: 'password_changed',
  ENROLMENT_OFFERED: 'enrolment_offered',
  FACTOR_REPLACED: 'factor_replaced',
  CODES_ISSUED: 'codes_issued',
} as const;

export type CredentialsEvent =
  | { readonly type: typeof CREDENTIALS_EVENT.OPENED; readonly stage: OpenableStage }
  | { readonly type: typeof CREDENTIALS_EVENT.DISMISSED }
  | { readonly type: typeof CREDENTIALS_EVENT.ACTION_STARTED }
  | { readonly type: typeof CREDENTIALS_EVENT.ACTION_REFUSED; readonly failure: ApiFailure }
  | {
      readonly type: typeof CREDENTIALS_EVENT.PASSWORD_CHANGED;
      readonly otherSessionsTerminated: number;
    }
  | {
      readonly type: typeof CREDENTIALS_EVENT.ENROLMENT_OFFERED;
      readonly offer: AdminEnrolment;
      /** The password that opened it, which its confirmation sends again. */
      readonly password: string;
    }
  | { readonly type: typeof CREDENTIALS_EVENT.FACTOR_REPLACED }
  | { readonly type: typeof CREDENTIALS_EVENT.CODES_ISSUED; readonly codes: readonly string[] };

const idle = { kind: CREDENTIALS_STAGE.IDLE } as const;

export const initialCredentialsState = (arrival: CredentialsArrival | undefined): CredentialsState => ({
  stage: idle,
  pending: false,
  notice: arrival === CREDENTIALS_ARRIVAL.RECOVERED ? { kind: CREDENTIALS_NOTICE.RECOVERED } : null,
  returnTo: null,
});

/** The card a stage opens, or `null` at rest. */
export const stageSection = (stage: CredentialsStage): CredentialsSection | null => {
  switch (stage.kind) {
    case CREDENTIALS_STAGE.IDLE:
      return null;
    case CREDENTIALS_STAGE.CHANGING_PASSWORD:
      return CREDENTIALS_SECTION.PASSWORD;
    case CREDENTIALS_STAGE.BEGINNING_ENROLMENT:
    case CREDENTIALS_STAGE.ENROLLING:
      return CREDENTIALS_SECTION.FACTOR;
    case CREDENTIALS_STAGE.ISSUING_CODES:
    case CREDENTIALS_STAGE.SHOWING_CODES:
      return CREDENTIALS_SECTION.RECOVERY_CODES;
  }
};

/** Where a notice is drawn: inside the card it speaks for, or — `null` — above them all. */
export const noticeSection = (notice: CredentialsNotice): CredentialsSection | null => {
  switch (notice.kind) {
    case CREDENTIALS_NOTICE.RECOVERED:
      return null;
    case CREDENTIALS_NOTICE.PASSWORD_CHANGED:
      return CREDENTIALS_SECTION.PASSWORD;
    case CREDENTIALS_NOTICE.FACTOR_REPLACED:
      return CREDENTIALS_SECTION.FACTOR;
    case CREDENTIALS_NOTICE.REFUSED:
      return notice.section;
  }
};

/**
 * Whether a trigger may open its card now. Not while a write runs, whose answer would land in a card no longer open — and
 * not while codes are on screen, which are shown once: a press elsewhere would destroy the only copy.
 */
export const cardMayOpen = ({ stage, pending }: Pick<CredentialsState, 'stage' | 'pending'>): boolean =>
  !pending && stage.kind !== CREDENTIALS_STAGE.SHOWING_CODES;

/** What opening or closing a card leaves of the notice: the arrival's, which speaks of what the cards are for. */
const arrivalOf = (notice: CredentialsNotice | null): CredentialsNotice | null =>
  notice?.kind === CREDENTIALS_NOTICE.RECOVERED ? notice : null;

/** The open card back at rest, saying `notice`, with focus handed to its trigger. */
const closed = (state: CredentialsState, notice: CredentialsNotice | null): CredentialsState => ({
  stage: idle,
  pending: false,
  notice,
  returnTo: stageSection(state.stage),
});

export function credentialsReducer(state: CredentialsState, event: CredentialsEvent): CredentialsState {
  switch (event.type) {
    case CREDENTIALS_EVENT.OPENED:
      return cardMayOpen(state)
        ? { stage: { kind: event.stage }, pending: false, notice: arrivalOf(state.notice), returnTo: null }
        : state;

    case CREDENTIALS_EVENT.DISMISSED:
      // A cancel, or the codes put away — and never while the write runs.
      return state.pending ? state : closed(state, arrivalOf(state.notice));

    case CREDENTIALS_EVENT.ACTION_STARTED:
      // The last notice goes with the next write, the arrival's included: a refusal above the retry it is about, still
      // running, reads as that retry's own answer.
      return { ...state, pending: true, notice: null, returnTo: null };

    case CREDENTIALS_EVENT.ACTION_REFUSED: {
      // The card stays open: the refusal is read beside the form it refused, and a code the new authenticator did not
      // confirm leaves its secret on screen to retype against. With no card open there is nowhere to place it.
      const section = stageSection(state.stage);
      return section === null
        ? state
        : {
            ...state,
            pending: false,
            notice: { kind: CREDENTIALS_NOTICE.REFUSED, section, failure: event.failure },
          };
    }

    case CREDENTIALS_EVENT.PASSWORD_CHANGED:
      return closed(state, {
        kind: CREDENTIALS_NOTICE.PASSWORD_CHANGED,
        otherSessionsTerminated: event.otherSessionsTerminated,
      });

    case CREDENTIALS_EVENT.ENROLMENT_OFFERED:
      // The staged secret on screen is the feedback; a success notice beside it would narrate it.
      return {
        ...state,
        stage: { kind: CREDENTIALS_STAGE.ENROLLING, offer: event.offer, password: event.password },
        pending: false,
      };

    case CREDENTIALS_EVENT.FACTOR_REPLACED:
      return closed(state, { kind: CREDENTIALS_NOTICE.FACTOR_REPLACED });

    case CREDENTIALS_EVENT.CODES_ISSUED:
      // Shown once, and the list is its own announcement.
      return { ...state, stage: { kind: CREDENTIALS_STAGE.SHOWING_CODES, codes: event.codes }, pending: false };
  }
}
