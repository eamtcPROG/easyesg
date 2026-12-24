import styles from './completion-bar.module.css';

/**
 * How much of a report is complete, drawn as a thin bar (tasks 42.2, 293; `design_spec.md` S-42, S-47) — **always beside
 * words that say the same**, so it is decoration to a screen reader and carries nothing alone (UX-102).
 *
 * **Not the completeness meter** (§11.5), which counts what is resolved, reasoned and outstanding in one report and
 * never draws a single percentage: this one lets a reader compare a column of reports at a glance.
 *
 * As wide as what holds it. **In `shared/`** because `ReportCompletion` and `CompletionPercent` both draw it.
 */
export function CompletionBar({ percent }: { /** 0 … 100. */ readonly percent: number }) {
  return (
    <span className={styles.bar} aria-hidden="true">
      <span className={styles.done} style={{ inlineSize: `${percent}%` }} />
    </span>
  );
}
