import type { CSSProperties, ReactNode } from 'react';
import styles from './topic-slot.module.css';

/** A place on a shelf: what stands there, and its caption on the floor beneath. `order` is its turn to stand up. */
export function TopicSlot({
  order,
  caption,
  children,
}: {
  readonly order: number;
  readonly caption: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.slot} style={{ '--order': order } as CSSProperties}>
      <div className={styles.thing}>{children}</div>
      <div className={styles.caption}>{caption}</div>
    </div>
  );
}
