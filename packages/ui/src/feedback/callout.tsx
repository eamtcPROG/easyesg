import type { ReactNode } from 'react';
import { CALLOUT_INTENT, type CalloutIntent } from './callout-vocabulary';
import styles from './callout.module.css';
import { IntentIcon } from './intent-icon';

/**
 * Callout — §8.3's context-scoped feedback vehicle, coloured by what it means (`callout-vocabulary.ts`).
 *
 * Nothing in Feedback ships with fewer than three parts (§11.5), and the API enforces it the
 * way the inventory asks — **the "what now" slot is required rather than optional**: `title` is
 * what happened, `children` is the consequence, `action` is the step that resolves or follows
 * it. A message with no next step is a defect at the type level, not a review finding.
 *
 * **`action={null}` is how a caller says the next step is already inside `children`** (27 Aug
 * 2026). The slot stays required, so it cannot be forgotten — but a *server-composed* message is
 * the case the original rule did not anticipate: NFR-79 makes the API's `detail` carry all three
 * parts in one sentence, so `identity.sign_in.credential_invalid` already ends *"Verificați datele
 * introduse și încercați din nou"*. Five screens were passing a catalogue string beside it that
 * duplicated that clause verbatim — and, worse, kept saying "try again" over a throttle refusal
 * whose detail says to wait. `null` is a decision the reader of the code can see; leaving the slot
 * to a fixed sentence was one nobody had taken.
 *
 * Error and warning announce (`role="alert"`); the rest are polite (`role="status"`). The icon
 * is never the sole carrier (UX-102): intent is also stated by the title the caller writes.
 *
 * States (§8.1): one per intent. A callout is a settled message; what is still loading has none.
 */
export interface CalloutProps {
  intent: CalloutIntent;
  /**
   * The mark of what the callout is about, in place of its intent's — an eye where somebody can see the report (task
   * 290). An SVG that takes its size and its colour from the circle; decoration, as the intent's own is.
   */
  icon?: ReactNode;
  /** What happened. Localized by the caller, like every string in this package. */
  title: ReactNode;
  /** So what — the consequence. */
  children: ReactNode;
  /**
   * What now — the action or next step. **Required, and `null` is a legitimate value**: pass a node
   * where this screen owns a step the message cannot express (typically one that *navigates*), and
   * `null` where `children` is a server-composed message already carrying it. Required-but-nullable
   * is the shape that forces the question without forcing an answer that would be a duplicate.
   */
  action: ReactNode | null;
}

export function Callout({ intent, icon, title, children, action }: CalloutProps) {
  return (
    <div
      role={
        intent === CALLOUT_INTENT.ERROR || intent === CALLOUT_INTENT.WARNING ? 'alert' : 'status'
      }
      className={`${styles.callout} ${styles[intent]}`}
    >
      <IntentIcon intent={intent}>{icon}</IntentIcon>
      <div className={styles.content}>
        <div className={styles.message}>
          <p className={styles.title}>{title}</p>
          <div className={styles.body}>{children}</div>
        </div>
        {/* No slot for `null`: an empty one still took 8px under the message (24 Oct 2026). */}
        {action === null ? null : <div className={styles.action}>{action}</div>}
      </div>
    </div>
  );
}
