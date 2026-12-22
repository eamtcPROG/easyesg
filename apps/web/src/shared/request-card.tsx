import { Panel } from '@easyesg/ui';
import type { ReactNode } from 'react';
import styles from './request-card.module.css';

/**
 * The one white card a request to a company is written in (task 293; `design_spec.md` S-41, S-45): the fields, what
 * sending does, and — below a rule — the buttons, with a fact about the reader's own list at the row's end where the
 * screen has one.
 *
 * **In `shared/`** because the advisor's request and the monitor's both draw it. It holds no form: the caller's wraps it.
 */
export function RequestCard({
  children,
  steps,
  actions,
  note,
}: {
  /** The fields. */
  readonly children: ReactNode;
  /** `SendingSteps`. */
  readonly steps: ReactNode;
  readonly actions: ReactNode;
  /** S-41's client counter. */
  readonly note?: ReactNode;
}) {
  return (
    <Panel className={styles.card}>
      <div className={styles.fields}>{children}</div>
      {steps}
      <div className={styles.foot}>
        <div className={styles.actions}>{actions}</div>
        {note}
      </div>
    </Panel>
  );
}
