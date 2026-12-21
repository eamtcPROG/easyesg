import type { Notice } from '@/lib/notice';
import type { AccessRow } from './access';
import { ACCESS_PANEL, type AccessPanel } from './access-panel';

/**
 * S-16's interaction state, as one value and the events that move it (26 Aug 2026, project owner).
 *
 * **Three `useState`s became one reducer because they were never three states.** The first cut held
 * `pendingRowKey`, `notice` and `confirming` separately, and every handler set two or three of them:
 * an action's completion wrote all three, `dismiss` wrote one and left the others as they were. That
 * is the shape a reducer exists for — the scattered writes are one event described three times, and
 * the reader has to reconstruct "what happens when an action settles" from three call sites.
 *
 * **Writing the whole next state is what found the defects.** Two fields were being left stale, and
 * neither was visible while each `setX` was read on its own:
 *
 * - Starting an action kept the previous action's notice on screen, so a stale *"the invitation has
 *   been sent"* sat above a removal that was still running.
 * - Opening a confirmation did the same: a success callout from one action framing a dialogue
 *   asking about a different one, which reads as though the two are related.
 *
 * Both are now single lines in the reducer, and they are single lines *because* every branch has to
 * name the whole state. That is the argument for this shape over three setters, more than the
 * batching is.
 *
 * **Pure, and in its own module**, for the reason `access.ts` is: a reducer is a function from state
 * and event to state, so its transitions are a unit spec rather than a browser journey — including
 * the ones a journey would never reach, like an action settling while a dialogue is still open.
 */

/** Which confirmation the dialogue is asking for. Both are consequence-disclosing (UX-70). */
export const CONFIRMATION = {
  /** UC-63 — withdraw a member's access. */
  REMOVE: 'remove',
  /** UC-61 — withdraw an outstanding invitation. */
  REVOKE: 'revoke',
} as const;

export type ConfirmationKind = (typeof CONFIRMATION)[keyof typeof CONFIRMATION];

export interface Confirmation {
  readonly kind: ConfirmationKind;
  readonly row: AccessRow;
}

/**
 * A completed action, reported beside the list.
 *
 * **The shape moved to `@/lib/notice` on 28 Aug 2026** and is re-exported here so this module
 * stays the one place to ask what S-16's state is. It moved because S-28 had grown an identical
 * copy of the same four-branch outcome-to-notice translation, and two copies of an NFR-79 rule is
 * how one of them ends up saying "try again" over a throttle refusal.
 *
 * The `action` slot is required by `Callout` for exactly the reason this screen first got wrong:
 * filled with a control's label ("Actions") it reads as decoration, and the reader is left without
 * the sentence saying what to do next. On a success that sentence is honestly "nothing", and
 * saying so is not the same as omitting it — which is why this screen still passes one.
 */
export type { Notice };

/**
 * Which place shows the notice (28 Aug 2026; a view or a page apiece since task 289).
 *
 * **A view has several places an outcome can be reported, and only ever one outcome.** The list
 * reports row actions at its head; each dialogue — the invitation's, the reminder's — reports a refusal
 * beside the form that was refused, and it must: the dialogue covers the list, so a refusal said at the
 * list's head would be said behind the thing the reader is looking at. A sent invitation or reminder is
 * the list's since both forms became dialogues (28 Sep 2026): the dialogue closes, and the notice stands
 * above the list.
 *
 * Holding the region **in the notice** is what lets both be true at once: one value, so two
 * settled outcomes can never be on screen together, and `ACTION_STARTED` clears whichever is
 * showing no matter which region started the new action.
 */
export const NOTICE_REGION = {
  /** The members and invitations list, at its head. */
  LIST: 'list',
  /** The invite dialogue, above the form whose submission was refused. */
  INVITE: 'invite',
  /** The reminder dialogue (task 50.3; a dialogue since 28 Sep 2026), above the form it refused. */
  REMIND: 'remind',
  /** A member's role (task 289), above the choice it refused. */
  ROLE: 'role',
  /** A colleague's clients (task 116.6), above the choice it refused. */
  CLIENTS: 'clients',
  /** *Advisors* and a firm's page (tasks 119, 289), at their head: a request answered, a grant changed or revoked. */
  ADVISOR: 'advisor',
  /** The review of a firm's request (task 119.1), above the answer it refused. */
  REVIEW: 'review',
  /** The change of a firm's grant (task 119.4), above the change it refused. */
  CHANGE: 'change',
  /** The access code (task 119.5), above the generation it refused. */
  CODE: 'code',
  /** *Monitoring* and an organization's page (tasks 246, 289), at their head: a request answered, access revoked. */
  MONITOR: 'monitor',
  /** The review of a monitoring organization's request (task 246), above the answer it refused. */
  MONITOR_REVIEW: 'monitor_review',
  /** The naming of the report that answers a monitor's request (task 247), above the naming it refused. */
  MONITOR_NAME: 'monitor_name',
} as const;

export type NoticeRegion = (typeof NOTICE_REGION)[keyof typeof NOTICE_REGION];

/**
 * Where each dialogue says a refusal: in itself — **but a revocation's** (task 119.3), whose consequence dialogue holds
 * no notice: its refusal closes it and is said at the head of the page it is over, the firm's or the monitoring
 * organization's (task 246). The list's region belongs to no dialogue.
 */
export const PANEL_NOTICE_REGION: Readonly<Record<AccessPanel, NoticeRegion>> = {
  [ACCESS_PANEL.INVITE]: NOTICE_REGION.INVITE,
  [ACCESS_PANEL.REMIND]: NOTICE_REGION.REMIND,
  [ACCESS_PANEL.ROLE]: NOTICE_REGION.ROLE,
  [ACCESS_PANEL.CLIENTS]: NOTICE_REGION.CLIENTS,
  [ACCESS_PANEL.REVIEW]: NOTICE_REGION.REVIEW,
  [ACCESS_PANEL.CHANGE]: NOTICE_REGION.CHANGE,
  [ACCESS_PANEL.REVOKE]: NOTICE_REGION.ADVISOR,
  [ACCESS_PANEL.CODE]: NOTICE_REGION.CODE,
  [ACCESS_PANEL.MONITOR_REVIEW]: NOTICE_REGION.MONITOR_REVIEW,
  [ACCESS_PANEL.MONITOR_REVOKE]: NOTICE_REGION.MONITOR,
  [ACCESS_PANEL.MONITOR_NAME]: NOTICE_REGION.MONITOR_NAME,
  [ACCESS_PANEL.MONITOR_UNNAME]: NOTICE_REGION.MONITOR,
};

/**
 * The notices a head says, which outlive a dialogue's closing: *People*'s, *Advisors*' and *Monitoring*'s, each with
 * the pages beneath it.
 */
const REGION_NOTICES: readonly NoticeRegion[] = [NOTICE_REGION.LIST, NOTICE_REGION.ADVISOR, NOTICE_REGION.MONITOR];

/** A notice and the region that renders it. */
export interface PlacedNotice extends Notice {
  readonly region: NoticeRegion;
}

export interface AccessState {
  /** What the last completed action said, or nothing since the last thing the reader started. */
  readonly notice: PlacedNotice | null;
  /** The decision currently being asked for, or nothing. */
  readonly confirming: Confirmation | null;
  /**
   * The row whose action is running, by row key — **not a screen-wide flag.**
   *
   * A boolean here would disable every control on every row while any one action ran, which is what
   * `useTransition`'s per-component pending flag did before this state existed.
   */
  readonly pendingRowKey: string | null;
  /**
   * Which dialogue was open **when this state last saw the address** (28 Sep 2026), or none.
   *
   * The address decides which is open (`access-panel.ts`); this is the edge the provider compares it
   * against, so that opening and closing are events here however they happened — a button, a row's
   * action, the close control, Back, Forward. An event dispatched only by a button would leave Forward
   * reopening a dialogue over the refusal a previous attempt left.
   */
  readonly panel: AccessPanel | null;
}

export const INITIAL_ACCESS_STATE: AccessState = {
  notice: null,
  confirming: null,
  pendingRowKey: null,
  panel: null,
};

/**
 * What can happen to this screen. Named for the **event**, not for the field it writes —
 * `ACTION_SETTLED`, not `SET_NOTICE`, because one event moves three fields and a setter-shaped name
 * would be the three `useState`s again wearing a reducer's clothes.
 */
export const ACCESS_EVENT = {
  /** A consequence-disclosing action was asked for: the dialogue opens. */
  CONFIRMATION_REQUESTED: 'confirmation_requested',
  /** The reader backed out of it. */
  CONFIRMATION_DISMISSED: 'confirmation_dismissed',
  /** An action left for the server — a row's, or a dialogue's form. */
  ACTION_STARTED: 'action_started',
  /** It came back — with what it said, whether that is a success or a refusal. */
  ACTION_SETTLED: 'action_settled',
  /** The address came to name a dialogue — from none, or from the other one. */
  PANEL_OPENED: 'panel_opened',
  /** It stopped naming one — the close control, Escape, Back, or a sent form. */
  PANEL_CLOSED: 'panel_closed',
} as const;

export type AccessEventType = (typeof ACCESS_EVENT)[keyof typeof ACCESS_EVENT];

export type AccessEvent =
  | { readonly type: typeof ACCESS_EVENT.CONFIRMATION_REQUESTED; readonly confirmation: Confirmation }
  | { readonly type: typeof ACCESS_EVENT.CONFIRMATION_DISMISSED }
  /** `rowKey` is null for an action no row owns — a dialogue form's submission. */
  | { readonly type: typeof ACCESS_EVENT.ACTION_STARTED; readonly rowKey: string | null }
  | { readonly type: typeof ACCESS_EVENT.ACTION_SETTLED; readonly notice: PlacedNotice }
  | { readonly type: typeof ACCESS_EVENT.PANEL_OPENED; readonly panel: AccessPanel }
  | { readonly type: typeof ACCESS_EVENT.PANEL_CLOSED };

export function accessReducer(state: AccessState, event: AccessEvent): AccessState {
  switch (event.type) {
    case ACCESS_EVENT.CONFIRMATION_REQUESTED:
      // The notice goes: a success callout from the last action framing a dialogue about a
      // different one reads as though the two are connected.
      return { ...state, confirming: event.confirmation, notice: null };

    case ACCESS_EVENT.CONFIRMATION_DISMISSED:
      return { ...state, confirming: null };

    case ACCESS_EVENT.PANEL_OPENED:
      // The confirmation's reason, for the form dialogues: whatever the last action said is about
      // something else, and a refusal left by an earlier attempt is about a form now empty.
      return { ...state, panel: event.panel, notice: null };

    case ACCESS_EVENT.PANEL_CLOSED:
      // A refusal goes with the dialogue it was said in. A region's notice stays — a sent form reports at
      // its region's head and closes its dialogue, so clearing it here would erase the success it caused.
      return {
        ...state,
        panel: null,
        notice: state.notice !== null && REGION_NOTICES.includes(state.notice.region) ? state.notice : null,
      };

    case ACCESS_EVENT.ACTION_STARTED:
      // Same reason, and the more visible one: the previous action's outcome must not sit above a
      // row that is currently changing. **Regardless of which region either belongs to** — the
      // invite panel's "the invitation has been sent" surviving a removal in flight is the exact
      // defect this branch was written for, and it survived until 28 Aug 2026 only because that
      // panel held its outcome in a `useState` of its own, outside this reducer's reach.
      return { ...state, pendingRowKey: event.rowKey, notice: null };

    default:
      // Everything at once, which is the case the three setters were spelling out by hand. The
      // dialogue closes whether or not the action came from one — an action started from a row
      // button has no dialogue to close, and `null` is already `null`. `panel` is the address's to
      // move, not an outcome's, so it passes through.
      return { ...state, notice: event.notice, confirming: null, pendingRowKey: null };
  }
}
