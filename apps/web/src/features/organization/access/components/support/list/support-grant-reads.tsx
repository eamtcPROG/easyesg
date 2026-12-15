import type { SupportAccessAccess } from '@easyesg/contracts';
import { getFormatter, getTranslations } from 'next-intl/server';
import { openedBy } from '../../../tools/support-access-history';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';
import styles from '../../styles/access.module.css';

/**
 * Every read support made under one grant, oldest first (task 238; FR-79 behaviour 6 as amended): the operator's
 * address, what was opened and when — what the organization was promised it would be shown.
 */
export async function SupportGrantReads({ accesses }: { readonly accesses: readonly SupportAccessAccess[] }) {
  const [t, format] = await Promise.all([
    getTranslations(`${SUPPORT_GRANTS_MESSAGES}.reads`),
    getFormatter(),
  ]);
  if (accesses.length === 0) return <p className={`t-body ${styles.lede}`}>{t('none')}</p>;

  return (
    <div>
      <p className={`t-label ${styles.readsHeading}`}>{t('heading', { count: accesses.length })}</p>
      <ul className={styles.reads}>
        {accesses.map((access, index) => {
          const opened = openedBy(access);
          return (
            <li key={`${access.occurredAt}-${index}`}>
              {t('entry', {
                operator: access.operatorEmail ?? t('unknownOperator'),
                what:
                  opened.module === null ? t(`what.${opened.purpose}`) : t('what.section', { module: opened.module }),
                time: format.dateTime(access.occurredAt, 'stamp'),
              })}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
