'use client';

import type { DisclosureField } from '@easyesg/contracts';
import { Calculator, Sigma } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { decimalForReading } from '@/lib/decimal-input';
import { answerWords } from '../../../tools/answer-words';
import { storedDraftOf } from '../../../tools/values';
import { isRowTotal, WORKED_OUT, type WorkedOut } from '../../../tools/worked-out';
import { useReaderCause } from '../../providers/validation-context';
import { FIELD_MESSAGES } from '../shared/step-messages';
import { useSumParts } from './use-sum-parts';
import styles from './worked-out-value.module.css';

/**
 * A figure worked out from the answers beside it, where an input would be (task 290; `design_spec.md` S-07 as amended
 * 22 Dec 2026): a dashed box nobody types in, with a sum's Σ or a calculator, its unit inside, and beneath a sum what
 * it added — *Worked out: 120 + 380*, each as its reporter typed it, while the total keeps the places the exports print.
 *
 * **Not the design system's Read-only value**: that is an answer somebody gave which this reader cannot change, and its
 * lock says why. Nobody gave this one. Only the tenant application works figures out in front of the reader, so it is
 * this app's (UX-89 as amended).
 *
 * **A total typed before the platform added it up says so** (FR-29 behaviour 3): it stands until one of its parts is
 * entered, and a reader who sees 500 with nothing beside it is owed the reason.
 */
export function WorkedOutValue({
  field,
  as,
  unit,
  figures,
}: {
  readonly field: DisclosureField;
  readonly as: Exclude<WorkedOut, typeof WORKED_OUT.EMISSION>;
  readonly unit: string | null;
  /** The step's figures as it was read, by the write queue's key. */
  readonly figures: ReadonlyMap<string, string | null>;
}) {
  const t = useTranslations(FIELD_MESSAGES);
  const format = useFormatter();
  // To a reader the report is closed to, a sentence about what entering something would do is noise.
  const closed = useReaderCause() !== null;
  const parts = useSumParts(field, figures);
  const words = { unnamed: t('unnamed'), yes: t('yes'), no: t('no') };
  const figure = answerWords({ field, draft: storedDraftOf(field), words, format });
  const Icon = as === WORKED_OUT.SUM ? Sigma : Calculator;

  const line =
    as !== WORKED_OUT.SUM
      ? null
      : parts.length > 0
        ? t('workedOut', { sum: parts.map((part) => decimalForReading({ value: part.value, format })).join(' + ') })
        : closed
          ? null
          : figure !== ''
            ? t('typedTotal')
            : isRowTotal(field)
              ? t('workedOutBeside')
              : null;

  return (
    <div className={styles.workedOut}>
      <div className={styles.box}>
        <Icon className={styles.icon} aria-hidden="true" />
        {figure === '' ? (
          <span className={styles.none}>
            <span className={styles.spoken}>{t('notWorkedOut')}</span>
          </span>
        ) : (
          <span className={styles.figure}>{figure}</span>
        )}
        {unit === null ? null : <span className={styles.unit}>{unit}</span>}
      </div>
      {line === null ? null : <p className={styles.line}>{line}</p>}
    </div>
  );
}
