import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { ArrowRight, CirclePlus, List, X } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import type { ApplicabilityNote as Note } from '../../../tools/applicability-notes';
import { noteWords, placeOf } from '../../../tools/applicability-words';
import { fieldHref } from '@/lib/field-href';
import { StepLink } from '../../shared/step-link';
import { APPLICABILITY_MESSAGES } from '../shared/step-messages';
import styles from './applicability-note.module.css';

/**
 * **UX-27's note: why these questions are asked, at the questions** (task 95; `architecture.md` §12.5.6's task-95 row
 * (1)) — the Reporting Core artboard's *"Two questions appeared because you reported 50 or more employees … Dismiss"*,
 * in the step that asks them, since every rule's field is in another module than its B1 driver.
 *
 * A `Callout` from the inventory, its three parts filled: how many questions an answer brought; why, the questions by
 * name, and what a change does — the retention promise UX-28 asks be stated up front; and the way to that answer. Its
 * close stands at its end, as `ExpiringCallout`'s does, over the box rather than in it, so the status region a screen
 * reader is read holds the note and not the button (task 290). The address is `fieldHref`'s, so it lands focus in the
 * driver's field as a finding's link does (task 42.3), and goes through `StepLink`, so leaving the step asks about
 * unsent work first. No directive: drawn inside `StepFields`, a client boundary already.
 */
export function ApplicabilityNote({
  note,
  reportId,
  onStep,
  onDismiss,
}: {
  readonly note: Note;
  readonly reportId: string;
  /** The element keys this step presents — where a follow-on's question is (task 80.1). */
  readonly onStep: ReadonlySet<string>;
  readonly onDismiss: () => void;
}) {
  const t = useTranslations(APPLICABILITY_MESSAGES);
  const format = useFormatter();
  const { title, reason, questions, body } = noteWords(t, format, note, onStep);
  const driver = note.cause.drivers[0];
  // The driver's own module since task 80.1 — B1's, B2's for C2's target, this step's for a follow-on's question.
  const where = placeOf({ cause: note.cause, onStep });

  return (
    <div className={styles.frame}>
      <Callout
        intent={CALLOUT_INTENT.INFO}
        icon={<List />}
        title={title}
        action={
          driver === undefined || driver.module === null ? null : (
            <span className={styles.see}>
              <TextLink asChild>
                <StepLink
                  href={fieldHref({
                    reportId,
                    module: driver.module,
                    field: { elementKey: driver.elementKey, dimensionKey: '', ordinal: 0 },
                  })}
                >
                  {t('note.see', where)}
                </StepLink>
              </TextLink>
              <ArrowRight aria-hidden="true" />
            </span>
          )
        }
      >
        <p className={styles.reason}>{reason}</p>
        <ul className={styles.questions}>
          {questions.map((question) => (
            <li key={question} className={styles.question}>
              <CirclePlus className={styles.mark} aria-hidden="true" />
              {question}
            </li>
          ))}
        </ul>
        {body}
      </Callout>
      <button type="button" className={styles.close} aria-label={t('note.dismiss')} onClick={onDismiss}>
        <X aria-hidden="true" />
      </button>
    </div>
  );
}
