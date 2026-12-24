import { Check } from 'lucide-react';
import { ARIA_CURRENT } from './nav-link-vocabulary';
import styles from './stepper.module.css';

/**
 * Stepper — §11.5's Navigation entry (task 286): where a reader stands in a short sequence they cannot walk freely —
 * S-28's three steps, S-36's two.
 *
 * **Steps are text, never links**, which is what tells this from the Wizard step list: an enrolment cannot be entered
 * at its last step. So there is no hover and nothing to focus.
 *
 * **Three things say which step is current** — the ring, the bold name and *Step 2 of 3* in words — and the tick a
 * finished one, so none rests on colour (UX-102). A screen reader hears the ordered list, the current step by
 * `aria-current`, and *done* from the caller's word beside each finished name.
 *
 * **Below the compact boundary the other steps' names are not drawn but still read**: three names do not fit, and the
 * words above say the position either way.
 *
 * States (§8.1, the applicable subset): done · current · to come. No loading or error: the sequence is known before
 * it is drawn. No text: every word arrives localized.
 */
export interface StepperStep {
  readonly key: string;
  readonly name: string;
}

export interface StepperProps {
  /** What the sequence is — *Two-step verification setup*. */
  readonly label: string;
  readonly steps: readonly StepperStep[];
  /** The current step's place, from 1. */
  readonly current: number;
  /** The same place in words — *Step 2 of 3*. */
  readonly position: string;
  /** What a screen reader hears after a finished step's name — *done*. */
  readonly doneLabel: string;
}

export function Stepper({ label, steps, current, position, doneLabel }: StepperProps) {
  return (
    <div className={styles.stepper}>
      <p className={styles.position}>{position}</p>
      <ol className={styles.steps} aria-label={label}>
        {steps.map((step, index) => (
          <Step key={step.key} name={step.name} number={index + 1} current={current} doneLabel={doneLabel} />
        ))}
      </ol>
    </div>
  );
}

function Step({
  name,
  number,
  current,
  doneLabel,
}: {
  readonly name: string;
  readonly number: number;
  readonly current: number;
  readonly doneLabel: string;
}) {
  if (number === current) {
    return (
      <li className={`${styles.step} ${styles.current}`} aria-current={ARIA_CURRENT.STEP}>
        <span className={styles.ring} aria-hidden="true">
          {number}
        </span>
        <span className={styles.name}>{name}</span>
      </li>
    );
  }

  const done = number < current;
  return (
    <li className={done ? `${styles.step} ${styles.done}` : styles.step}>
      <span className={styles.ring} aria-hidden="true">
        {done ? <Check className={styles.tick} /> : number}
      </span>
      <span className={`${styles.name} ${styles.other}`}>
        {name}
        {done ? <span className={styles.visuallyHidden}> {doneLabel}</span> : null}
      </span>
    </li>
  );
}
