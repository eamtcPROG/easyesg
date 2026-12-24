import type { ReactNode } from 'react';
import { PageHeading } from './page-heading';
import { RECORD_FOOT, type RecordFoot } from './record-foot-vocabulary';
import styles from './record-shell.module.css';

/**
 * The Record archetype (§4.6) in its **card** form — the design review's form screen (task 288): the back bar, the title
 * with the record's state beside it, the record's groups inside **one** white card with its commit at the card's foot,
 * and a side column beside it where the page has the room.
 *
 * **A second form rather than a flag on `RecordShell`**, because the anatomy differs, which is UX-89's test: a
 * `RecordShell` is a measure-bounded column of boxed sections with its save below them, and this is one wide surface
 * holding the sections, a foot bar inside it, and a column beside it. **The heading structure is the same and is
 * shared, not restated**: the sections are `RecordSection`, one `<h2>` each under this file's one `<h1>`, and the
 * stylesheet they share is what takes their boxes off inside the card.
 *
 * **The bar is a slot**: a record beneath another page passes a `BackBar`, and one that is a section's own address
 * passes none (UX-139). It is drawn first, which is the one thing `BackBar` asks of its caller.
 *
 * **The fields are the caller's to arrange** — `RecordFields` sets them two to a row where the card has the room.
 *
 * **No text and no router**, the package rule: every word arrives as a prop or a node.
 *
 * **What the last commit came to is said where it was pressed**: `answer` takes a line of the foot above the buttons, so
 * a save made from the middle of a long form is answered in view. A record whose foot is gone — one that has just been
 * locked — says it above the card instead, which is the one place left.
 *
 * States (§8.1): those of the Record it frames — why it is read-only is `notice`, above the card it explains, and a
 * Record with nothing to commit passes no `actions`.
 */
export interface RecordCardProps {
  /** A `BackBar`, for a record whose address lies beneath another page's. */
  bar?: ReactNode;
  /** What object this is — the page's one `<h1>`. */
  title: ReactNode;
  /** The record's state beside the title — a `StatusChip`. */
  state?: ReactNode;
  /** One or two sentences under the title (UX-17). */
  summary?: ReactNode;
  /** Why the record is read-only, or anything else true of all of it — a `Callout`, above the card. */
  notice?: ReactNode;
  /** What the last commit came to. Drawn with the commit, and above the card once there is none; may render nothing. */
  answer?: ReactNode;
  /** The record's commit, in the card's foot. */
  actions?: ReactNode;
  /** Where that foot stands — `RECORD_FOOT.STICKY` for a form taller than the window. */
  foot?: RecordFoot;
  /** The side column — a `RecordAside`: beside the card where both fit, beneath it otherwise. */
  aside?: ReactNode;
  /** The form's error summary first, then `RecordSection`s. */
  children: ReactNode;
}

export function RecordCard({
  bar,
  title,
  state,
  summary,
  notice,
  answer,
  actions,
  foot = RECORD_FOOT.REST,
  aside,
  children,
}: RecordCardProps) {
  return (
    <div className={styles.card}>
      {bar}
      <PageHeading title={title} state={state} summary={summary} />

      <div className={aside ? `${styles.layout} ${styles.layoutWithAside}` : styles.layout}>
        <div className={styles.main}>
          {notice}
          {actions ? null : <div className={styles.answer}>{answer}</div>}
          <div className={styles.surface} data-foot={actions ? foot : undefined}>
            <div className={styles.surfaceBody}>{children}</div>
            {actions ? (
              <div className={styles.surfaceActions}>
                <div className={styles.answer}>{answer}</div>
                {actions}
              </div>
            ) : null}
          </div>
        </div>
        {aside}
      </div>
    </div>
  );
}
