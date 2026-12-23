import type { ReactNode } from 'react';
import { FocusCard } from '@/shared/focus-card';
import { FocusHeading } from '@/shared/focus-heading';
import { MASCOT_POSE } from '@/shared/mascot';
import styles from '../styles/identity-screens.module.css';

/**
 * A Focus screen with nothing left to do on it but leave (task 287; `design_spec.md` S-03, S-35): what happened as the
 * title, the worried leaf on a calm card, what it came to and what to do about it as two paragraphs, and one button.
 *
 * **No callout**, though both screens drew one: the reader did nothing wrong and nothing here can be put right, so there
 * is no error to report — there is a sentence and a way on.
 *
 * In `identity/shared/components/` because S-03's unusable invitation and S-35 are both this, and differ in their words
 * alone.
 */
export function DeadEnd({
  title,
  body,
  next,
  action,
}: {
  readonly title: string;
  /** What happened, and what it came to. */
  readonly body: string;
  /** What the reader can do about it. */
  readonly next: string;
  /** The one way on: a `Button`, which the card draws at its width. */
  readonly action: ReactNode;
}) {
  return (
    <>
      <FocusHeading title={title} mascot={MASCOT_POSE.WORRIED} />
      <FocusCard>
        <div className={styles.told}>
          <p>{body}</p>
          <p className={styles.toldNext}>{next}</p>
        </div>
        {action}
      </FocusCard>
    </>
  );
}
