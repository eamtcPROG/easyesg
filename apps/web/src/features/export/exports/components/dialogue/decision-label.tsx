import type { ReactNode } from 'react';
import styles from '../styles/exports.module.css';

/**
 * One of the dialogue's two decisions, named and numbered as the review draws it (task 291). **The number is for the eye
 * alone**: the words are the group's accessible name, and *1 Format* would be read as part of it.
 */
export function DecisionLabel({ number, children }: { readonly number: number; readonly children: ReactNode }) {
  return (
    <span className={styles.decisionLabel}>
      <span className={styles.decisionNumber} aria-hidden="true">
        {number}
      </span>
      {children}
    </span>
  );
}
