'use client';

import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { Info, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import styles from '../styles/line-card.module.css';
import { CommitArea } from './commit-area';

/**
 * A line with no figure (task 291; UX-14): that it is left out of the totals, the way back to entering one, and why —
 * the reason, open to edit, that the report's reader sees beside the line.
 *
 * **Chosen and not yet answered, it says what the reason will do**: the figure the line held still counts until the
 * reason is written, since nothing is sent before it.
 */
export function LineReason({
  reason,
  readOnly,
  onReason,
  onMeasured,
}: {
  /** The reason the line holds, or `null` while it is being asked for. */
  readonly reason: string | null;
  readonly readOnly: boolean;
  /** Answers the refusal's words, or `null`. */
  readonly onReason: (reason: string) => string | null;
  readonly onMeasured: () => void;
}) {
  const t = useTranslations(`${CALCULATOR_MESSAGES}.line`);
  return (
    <>
      <div className={styles.bar}>
        <p className={styles.barNote}>
          <Info aria-hidden="true" />
          {reason === null ? t('reasonOwed') : t('notCounted')}
        </p>
        {readOnly ? null : (
          <Button variant={BUTTON_VARIANT.SUBTLE} className={styles.barAction} onClick={onMeasured}>
            <Pencil aria-hidden="true" />
            {t('measured')}
          </Button>
        )}
      </div>
      <div className={styles.area}>
        {readOnly ? (
          <dl className={styles.reason}>
            <dt className={styles.cellLabel}>{t('reason')}</dt>
            <dd>{reason}</dd>
          </dl>
        ) : (
          <div className={styles.reason}>
            <CommitArea
              key={reason ?? ''}
              label={t('reason')}
              help={t('reasonHelp')}
              value={reason ?? ''}
              onCommit={onReason}
            />
          </div>
        )}
      </div>
    </>
  );
}
