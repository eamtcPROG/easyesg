import type { ReactNode } from 'react';
import styles from './focus-heading.module.css';
import { Mascot, type MascotPose } from './mascot';

/**
 * The one-card layout's title (task 287; `design_spec.md` §4.6): the screen's `h1`, at most a sentence beneath it, and,
 * where a pose is named, the mascot standing on the card's top edge at the title's end.
 *
 * **With a mascot the card follows at once**, because the figure stands on it; without one the space between is the
 * title's to leave. That is why the two are one component rather than a heading and a picture each screen spaces.
 *
 * In `shared/` because `identity` and `organization` both draw it, with `FocusCard` beneath.
 */
export function FocusHeading({
  title,
  lede,
  mascot,
}: {
  readonly title: string;
  readonly lede?: ReactNode;
  readonly mascot?: MascotPose;
}) {
  const words = (
    <>
      <h1 className={`t-heading-1 ${styles.title}`}>{title}</h1>
      {lede ? <p className={`t-body ${styles.lede}`}>{lede}</p> : null}
    </>
  );

  if (mascot === undefined) return <div className={styles.heading}>{words}</div>;

  return (
    <div className={styles.standing}>
      <div className={styles.words}>{words}</div>
      <Mascot pose={mascot} className={styles.figure} />
    </div>
  );
}
