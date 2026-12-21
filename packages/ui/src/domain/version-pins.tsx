import type { ReactNode } from 'react';
import styles from './version-pin-indicator.module.css';

/**
 * The versions one record is pinned to, together (task 288; `design_spec.md` §11.5, *Version pin indicator*) — two or
 * more `VersionPinIndicator`s, their words in one column and their numbers in the next, so two lines read as a pair.
 *
 * **A frame and nothing else**: which pins, and whether one is superseded, is each indicator's. In a table's cell the
 * two columns stand together; a side card sets the two `--version-pins-*` properties and they stand at its two edges.
 *
 * States (§8.1): none of its own.
 */
export interface VersionPinsProps {
  /** `VersionPinIndicator`s. */
  readonly children: ReactNode;
}

export function VersionPins({ children }: VersionPinsProps) {
  return <div className={styles.pins}>{children}</div>;
}
