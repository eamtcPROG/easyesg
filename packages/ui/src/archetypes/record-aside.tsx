import type { ReactNode } from 'react';
import styles from './record-aside.module.css';

/**
 * A record card's side column (task 288; `design_spec.md` §11.5) — one white card of ruled sections, each a small
 * heading, what it says, and at most one way on: a link, or the one act the record carries that is not its save.
 *
 * **One card rather than a panel per fact**, as every board of the review draws it: what stands beside a form is one
 * thing to glance at, and four boxes beside a form's own read as four more forms.
 *
 * **Its headings are `<h2>`s**, the record's own groups' level: each names a part of the same object, and the smaller
 * type says it is the quieter one.
 *
 * **No text and no router**, the package rule.
 *
 * States (§8.1): none of its own — a section with nothing to say is not passed.
 */
export interface RecordAsideProps {
  /** `RecordAsideSection`s. */
  readonly children: ReactNode;
}

export function RecordAside({ children }: RecordAsideProps) {
  return <div className={styles.aside}>{children}</div>;
}

export interface RecordAsideSectionProps {
  /** The section's id, naming its region through its heading. */
  readonly id: string;
  readonly heading: ReactNode;
  /** The section's one act, across the column — a `Button`. A link goes in `children`, at the text's end. */
  readonly action?: ReactNode;
  /** A quieter line under what the section says — why it is so, what it depends on. */
  readonly note?: ReactNode;
  readonly children: ReactNode;
}

export function RecordAsideSection({ id, heading, action, note, children }: RecordAsideSectionProps) {
  const headingId = `${id}-heading`;

  return (
    <section id={id} className={styles.section} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        {heading}
      </h2>
      <div className={styles.body}>{children}</div>
      {note ? <p className={styles.note}>{note}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </section>
  );
}
