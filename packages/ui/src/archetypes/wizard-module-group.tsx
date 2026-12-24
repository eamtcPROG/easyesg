import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import type { WizardStepState } from './wizard-step-vocabulary';
import styles from './wizard-module-group.module.css';

/**
 * A named group of steps with its roll-up — the Reporting Core rail's head, *Basic module · 5 of 10 done*, a bar of one
 * segment per step and a sentence on what is discounted and what waits, then the steps (task 179.1). The Comprehensive
 * Module is a second group in the same list, as the artboard's *rail after adding* draws it.
 *
 * **The bar is decoration and says so**: hidden from assistive technology, because the count beside it is the same fact
 * in words and each step says its own state. Its segments are the steps' states, in the steps' order.
 *
 * **The group's name labels its list rather than being a heading**: the list stands before the step's `h1` in the
 * document, and a heading here would put an `h2` above the page's only `h1`.
 *
 * **A group may fold to its heading line** (task 290): its name, its count, its bar and the control that opens it. The
 * control is the platform's own disclosure — a `<details>` — so it works before the page is interactive, find-in-page
 * opens it, and a screen reader is told whether it is open without a word from this package. A caller with one group and
 * nothing to choose between leaves `folded` out and gets no control.
 *
 * States (§8.1, the applicable subset): rest, folded, open; the note absent where nothing is discounted or waiting.
 */
export interface WizardModuleGroupProps {
  /** *Basic Module*. Localized by the caller; also the list's accessible name. */
  readonly name: string;
  /** *5 of 10 done*. */
  readonly count: ReactNode;
  /** One per step, in the steps' order. */
  readonly segments: readonly { readonly key: string; readonly state: WizardStepState }[];
  /** What is discounted from the count and what waits — omitted when there is neither. */
  readonly note?: ReactNode;
  /**
   * Whether the group starts folded to its heading line — the one not holding the open step. Left out, the group stands
   * open with no control.
   */
  readonly folded?: boolean;
  /** `WizardModuleItem`s. */
  readonly children: ReactNode;
}

export function WizardModuleGroup({ name, count, segments, note, folded, children }: WizardModuleGroupProps) {
  const foldable = folded !== undefined;
  // `span`s, because a `<summary>` holds phrasing content alone.
  const rollUp = (
    <>
      <span className={styles.heading}>
        <span className={styles.name}>{name}</span>
        <span className={styles.count}>{count}</span>
        {foldable ? (
          <span className={styles.control} aria-hidden="true">
            <ChevronDown className={styles.chevron} />
          </span>
        ) : null}
      </span>
      <span className={styles.segments} aria-hidden="true">
        {segments.map((segment) => (
          <span key={segment.key} className={styles.segment} data-state={segment.state} />
        ))}
      </span>
    </>
  );
  const steps = (
    <>
      {note ? <p className={styles.note}>{note}</p> : null}
      <ol className={styles.steps} aria-label={name}>
        {children}
      </ol>
    </>
  );

  return foldable ? (
    <details className={styles.group} open={!folded}>
      <summary className={styles.rollUp}>{rollUp}</summary>
      {steps}
    </details>
  ) : (
    <div className={styles.group}>
      <div className={styles.rollUp}>{rollUp}</div>
      {steps}
    </div>
  );
}
