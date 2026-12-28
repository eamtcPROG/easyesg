import { CircleAlert, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { useId } from 'react';
import { NumberWithUnit } from '../form/number-with-unit';
import styles from './disclosure-field.module.css';

/**
 * Disclosure field — §11.5's *"atomic unit; every variant shares one anatomy"*, and §6.2's only
 * screen-level layout diagram, which makes that anatomy normative rather than suggested.
 *
 * ```
 * Label (plain language)                          [state marker]
 * Help text — one or two sentences, plain language
 * [ value input ] [ unit ]        ← unit fixed or chosen, never free
 * ⓘ state message: what / consequence / action
 * ⌄ Why this is asked · standard reference · example
 * ─────────────────────────────────────────────
 * Prior period: 1 240 MWh · [Use last year's answer] · Changed 4 times · history     [Mark not available]
 * ```
 *
 * **The last line is the field's foot, one quiet row under a hairline since task 290**: what stood before, what may be
 * done with it, S-12's way in (task 84), and the declaration at the end — always present on a field somebody answers.
 *
 * **The input is a slot, and that is what "every variant shares one anatomy" means.** Ten disclosure
 * kinds answer into four typed columns, so the *control* differs per kind while the label, marker,
 * help, unit, comparative, message, not-available declaration and progressive disclosure do not.
 * Building the anatomy per module is the defect UX-89 names, and 36.1's own row says why it bites
 * hardest here: eleven modules copying a bespoke field would copy eleven omissions.
 *
 * **`notAvailable` is a required prop, not an optional one.** UX-15: the declaration is *"a
 * first-class action, not an alternative discovered after failing to answer"* — so a field that
 * could omit it would be a field that hides the only honest answer to a question the reporter cannot
 * answer. `unit` is optional because UX-14 binds quantitative fields only.
 *
 * **`help` is required for the same kind of reason.** UX-17 puts one to two sentences visible by
 * default and says *"the user shall never have to open anything to answer a normal question"*. An
 * optional prop would make the omission invisible; a required one makes it a decision.
 *
 * **And it describes the control, not only sits beside it** (task 241). The slot's control is the caller's, so the
 * anatomy gives its help and message the ids the caller names — `helpId`, `messageId`, as `labelId` names the question —
 * and the control points `aria-describedby` at them, help first. A context the controls read was declined: it would
 * teach every generic form control the disclosure anatomy and make this a client boundary, which a Server Component
 * could then not hand its children to.
 *
 * **No text, no router, no colour of its own** (the package rule, and UX-80). Every string arrives as
 * a node and every colour comes from a semantic token, which is what makes the dark scheme task 82
 * adds reach this component without it being touched — that is the whole of what a "dark map" means
 * for a component whose cascade has not gained one yet.
 *
 * **Drawn as `EasyESG Reporting Core.dc.html`'s card since task 179.2** (`design_spec.md` S-07's amendment of
 * 1 Oct 2026): each question a card, its edge in the marker's tone **when that tone is a finding's or a
 * declaration's** — warning, error, reasoned — and plain otherwise, so a field still to answer does not outline itself
 * in amber and a first visit is not a wall of it. The tone is the marker's, read rather than passed again: a second
 * prop for the card's tone would be one more place for the two to disagree. **Inside a group it is a row, not a
 * card** — a site's five questions inside the site's card — and that is the stylesheet's to say, from the `fieldset`
 * around it, because a prop for it would be a boolean every group's caller had to remember. `FieldColumns` is read the
 * same way (task 290): a figure's parts side by side, each this same anatomy with its head stacked over its control.
 *
 * **Beside its words once it is wide** (task 309): from 48rem of the column it stands in, the answer and what follows it
 * take a side of their own. The stylesheet's again, by the width of the container around the card, so a caller neither
 * asks for it nor can forget to.
 */

/**
 * The seven tones the token cascade defines (`--state-ok` … `--state-neutral`), and one that is the absence of them:
 * *unanswered* (task 290), a quiet pill with no edge, because a question nobody has reached is not a state to notice —
 * a first visit would otherwise be a wall of tags.
 *
 * **A tone rather than a disclosure state, deliberately.** The store's states — missing, ok,
 * inconsistency, error, invalid_url, not_available, not_material, nil_return — are persistence
 * vocabulary owned by `apps/api`, and `packages/ui` has no workspace dependencies at all: its values
 * feed the print layer and the email renderer too (UX-127), so pulling a model in for eight strings
 * would put it in every consumer's graph. Mapping a stored state to a tone is the app's job; the
 * design system owns how a tone looks.
 */
export const FIELD_TONE = {
  OK: 'ok',
  ATTENTION: 'attention',
  WARNING: 'warning',
  ERROR: 'error',
  REASONED: 'reasoned',
  PENDING: 'pending',
  NEUTRAL: 'neutral',
  UNANSWERED: 'unanswered',
} as const;

export type FieldTone = (typeof FIELD_TONE)[keyof typeof FIELD_TONE];

export interface DisclosureFieldProps {
  /** Plain language, never the taxonomy element key (CLAUDE.md's user-facing-text rule). */
  label: ReactNode;
  /**
   * UX-17: one to two sentences, visible by default. Required so an omission is a decision — `null` where the group
   * around the field has said it once for all its parts (task 290).
   */
  help: ReactNode;
  /** The state marker beside the label — the caller's words, in one of the seven tones. */
  marker?: ReactNode;
  markerTone?: FieldTone;
  /** The way to where the value came from, beside the marker that says so — *Edit in the company record* (task 290). */
  source?: ReactNode;
  /** The control for this kind: `TextField`, `Select`, `DateField`, a textarea, a checkbox. */
  children: ReactNode;
  /** UX-14: fixed by the taxonomy (`UnitLabel`) or chosen from a constrained list (`Select`). Never a free-text input. */
  unit?: ReactNode;
  /** UX-31 / FR-46: last year's value beside this year's input, where a prior period exists. */
  priorPeriod?: ReactNode;
  /** FR-47's per-field carry-forward, beside the comparative it would copy. */
  carryForward?: ReactNode;
  /** NFR-79's three parts — what happened, what it means, what to do — already localized. */
  message?: ReactNode;
  messageTone?: FieldTone;
  /** What the reader can do about the message, beneath it — *Answer this field after all* (task 290). */
  act?: ReactNode;
  /** UX-15's always-present declaration. Required by construction; `null` where the field already carries it. */
  notAvailable: ReactNode;
  /** UX-17's progressive disclosure: rationale, standard reference, worked example. */
  moreLabel?: string;
  more?: ReactNode;
  /**
   * The field's footer — its change history's way in, *Changed 4 times · history*, as `EasyESG Reporting Core.dc.html`'s
   * S-12 frame draws it beneath the field (UX-68; task 84). **Kept on a read-only field**: the history is read-only by
   * nature, and a locked report's trail still reads.
   */
  history?: ReactNode;
  /** Read-only (UX-13) removes the affordances and keeps the layout, rather than greying a form. */
  readOnly?: boolean;
  /**
   * The id of the visible label, so the control inside can point `aria-labelledby` at it and the
   * question's words are the input's programmatic name (UX-110) without being rendered twice.
   * Auto-generated if omitted.
   */
  labelId?: string;
  /**
   * The id of the help's element, so the control inside can point `aria-describedby` at it (task 241): UX-17 makes the
   * help visible, and a control not described by it leaves a screen reader with the question and no word of how to
   * answer it. Passed in, as `labelId` is, because the slot's control is the caller's — the anatomy cannot reach it.
   * Auto-generated if omitted, which leaves the help undescribed: a caller with a control in the slot passes it.
   */
  helpId?: string;
  /**
   * The id of the message's element, described **after** the help, so a reader arriving at a field hears its finding
   * as `TextField` speaks its error (task 241). The element exists only while `message` does — so the caller names it
   * in `aria-describedby` only when it passes one. Auto-generated if omitted.
   */
  messageId?: string;
}

export function DisclosureField({
  label,
  help,
  marker,
  markerTone = FIELD_TONE.NEUTRAL,
  source,
  children,
  unit,
  priorPeriod,
  carryForward,
  message,
  messageTone = FIELD_TONE.NEUTRAL,
  act,
  notAvailable,
  moreLabel,
  more,
  history,
  readOnly = false,
  labelId,
  helpId,
  messageId,
}: DisclosureFieldProps) {
  const id = useId();
  const labelElementId = labelId ?? `${id}-label`;
  const helpElementId = helpId ?? `${id}-help`;
  const messageElementId = messageId ?? `${id}-message`;

  // UX-13: read-only keeps the layout and removes the affordance, rather than rendering a disabled control that looks
  // like a field someone failed to fill in.
  const carry = readOnly ? null : carryForward;
  const declare = readOnly ? null : notAvailable;

  return (
    // `group` with an accessible name, so a screen reader announces which disclosure it is inside
    // when the input, the unit and the carry-forward control are three separate stops. Without it a
    // reporter tabbing through forty fields hears three unattached controls per question.
    <section
      className={styles.field}
      role="group"
      aria-labelledby={labelElementId}
      data-tone={marker ? markerTone : undefined}
    >
      <div className={styles.head}>
        <span className={styles.label} id={labelElementId}>
          {label}
        </span>
        {marker || source ? (
          <span className={styles.standing}>
            {marker ? (
              <span className={styles.marker} data-tone={markerTone}>
                {marker}
              </span>
            ) : null}
            {source}
          </span>
        ) : null}
      </div>

      {help ? (
        <p className={styles.help} id={helpElementId}>
          {help}
        </p>
      ) : null}

      {/* Everything on the answer's side of the question: beside its words where the card is wide, beneath them where it
          is not (task 309). The document's order is the reading order in both. */}
      <div className={styles.answer}>
        {/* UX-14's unit sits beside the value and is never a free-text box — the caller passes a fixed
            `UnitLabel` or a constrained control, and §11.5's Number-with-unit gives it its place (task 221). */}
        <div className={styles.control}>
          {unit ? <NumberWithUnit unit={unit}>{children}</NumberWithUnit> : children}
        </div>

        {/* One box for what follows the control, so `FieldColumns` can set each part's control on one line; it has no
            layout of its own anywhere else. */}
        <div className={styles.after}>
          {message ? (
            // `role="status"` rather than `alert`: a field-level verdict is not an interruption, and
            // forty alerts on one step would make the step unusable with a screen reader.
            <div className={styles.message} id={messageElementId} data-tone={messageTone} role="status">
              {/* The tone's mark, beside the words rather than instead of them — no state by colour alone (UX-101). */}
              {ALERTING_TONES.has(messageTone) ? (
                <CircleAlert className={styles.messageMark} size={16} aria-hidden="true" />
              ) : (
                <Info className={styles.messageMark} size={16} aria-hidden="true" />
              )}
              <div className={styles.messageWords}>{message}</div>
            </div>
          ) : null}
          {act ? <div className={styles.act}>{act}</div> : null}

          {more ? (
            <details className={styles.more}>
              <summary className={styles.moreSummary}>{moreLabel}</summary>
              <div className={styles.moreBody}>{more}</div>
            </details>
          ) : null}

          {priorPeriod || history || declare ? (
            <div className={styles.foot} data-field-foot>
              {priorPeriod ? <span className={styles.prior}>{priorPeriod}</span> : null}
              {priorPeriod && carry ? <span className={styles.carry}>{carry}</span> : null}
              {history ? <span className={styles.history}>{history}</span> : null}
              {declare ? <div className={styles.declare}>{declare}</div> : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** The tones a message warns in — drawn with the alert mark; every other tone informs, and takes the information mark. */
const ALERTING_TONES: ReadonlySet<FieldTone> = new Set([FIELD_TONE.ATTENTION, FIELD_TONE.WARNING, FIELD_TONE.ERROR]);
