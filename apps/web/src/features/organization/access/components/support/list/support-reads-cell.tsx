import type { SupportAccessAccess } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import { openedBy } from '../../../tools/support-access-history';
import styles from '../../styles/access.module.css';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';

/** How many reads a row shows before it folds them: a list of a dozen would be the height of the table. */
const SHOWN = 3;

/**
 * Every read support made under one grant, oldest first (task 238; FR-79 behaviour 6 as amended): what was opened, the
 * operator's address and when — what the organization was promised it would be shown. Folded beneath its count when
 * there are many, and never left out.
 */
export function SupportReadsCell({ accesses }: { readonly accesses: readonly SupportAccessAccess[] }) {
  const t = useTranslations(`${SUPPORT_GRANTS_MESSAGES}.reads`);
  const format = useFormatter();
  if (accesses.length === 0) return <span className={styles.muted}>{t('none')}</span>;

  const list = (
    <ul className={styles.reads}>
      {accesses.map((access, index) => {
        const opened = openedBy(access);
        return (
          <li key={`${access.occurredAt}-${index}`} className={styles.lines}>
            <span>{opened.module === null ? t(`what.${opened.purpose}`) : t('what.section', { module: opened.module })}</span>
            <span className={`${styles.sub} ${styles.anywhere}`}>
              {t('by', {
                operator: access.operatorEmail ?? t('unknownOperator'),
                time: format.dateTime(access.occurredAt, 'stamp'),
              })}
            </span>
          </li>
        );
      })}
    </ul>
  );

  if (accesses.length <= SHOWN) return list;
  return (
    <details>
      <summary className={styles.readsSummary}>{t('count', { count: accesses.length })}</summary>
      {list}
    </details>
  );
}
