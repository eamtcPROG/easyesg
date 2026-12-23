import styles from '../styles/credentials.module.css';

/**
 * Which of the enrolment step's two things comes first — drawn and not read out, since a screen reader meets the headings
 * in that order anyway.
 */
export function TaskNumber({ children }: { readonly children: number }) {
  return (
    <span className={styles.taskNumber} aria-hidden="true">
      {children}
    </span>
  );
}
