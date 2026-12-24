import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { Check, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { EXPORTS_MESSAGES } from '../shared/exports-messages';
import styles from '../styles/exports.module.css';

/**
 * What marking a report filed is, and the control that begins it (task 47.5, drawn by 291). **Before any file of the
 * report has been exported the control is there and unavailable, with its reason beside it** — where it was absent, and a
 * reporter who came to mark a report found a sentence and no idea what it was about.
 *
 * No directive: drawn inside the filing panel, a client boundary already.
 */
export function FilingOffer({
  titleId,
  exported,
  opened,
  onOpen,
}: {
  /** The heading's id, which names the region the panel draws. */
  readonly titleId: string;
  readonly exported: boolean;
  /** Whether the form below is open, which then carries the acts. */
  readonly opened: boolean;
  readonly onOpen: () => void;
}) {
  const t = useTranslations(EXPORTS_MESSAGES);
  const waitingId = useId();
  return (
    <div className={styles.filingHead}>
      <span className={styles.filingIcon} aria-hidden="true">
        <Check />
      </span>
      <div className={styles.filingWords}>
        <h2 id={titleId} className={`t-heading-3 ${styles.sectionTitle}`}>
          {t('filing.title')}
        </h2>
        <p className={styles.filingLede}>{t('filing.lede')}</p>
        {exported ? null : (
          <p id={waitingId} className={styles.filingWaiting}>
            {t('filing.waiting')}
          </p>
        )}
      </div>
      {opened ? null : (
        <Button
          variant={BUTTON_VARIANT.SECONDARY}
          disabled={!exported}
          aria-describedby={exported ? undefined : waitingId}
          onClick={onOpen}
        >
          {exported ? null : <Lock aria-hidden="true" />}
          {t('filing.open')}
        </Button>
      )}
    </div>
  );
}
