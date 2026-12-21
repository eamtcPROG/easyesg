import type { ClientAccessEntry } from '@easyesg/contracts';
import { RecordSection } from '@easyesg/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { calendarDay } from '@/lib/legal-date';
import { RELATIONSHIP_MESSAGES } from '../../shared/relationship-messages';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import styles from '../../styles/access.module.css';
import { ChangeAccessButton } from './change-access-button';

/** What a firm's grant opens, every company of it, and its last day — with the control that changes both together. */
export async function AdvisorOpens({ entry }: { readonly entry: ClientAccessEntry }) {
  const [t, tRelationship, format] = await Promise.all([
    getTranslations(ADVISOR_ACCESS_MESSAGES),
    getTranslations(RELATIONSHIP_MESSAGES),
    getFormatter(),
  ]);

  return (
    <RecordSection
      id="advisor-opens"
      heading={t('record.opens.heading')}
      description={t('record.opens.description')}
    >
      {entry.entities.length === 0 ? (
        <p className={styles.note}>{t('opensNone')}</p>
      ) : (
        <ul className={styles.rows}>
          {entry.entities.map((entity) => (
            <li key={entity.id} className={`${styles.row} ${styles.rowName}`}>
              {entity.name}
            </li>
          ))}
        </ul>
      )}
      <div className={styles.factAndAct}>
        <dl className={styles.fact}>
          <dt>{tRelationship('columns.lastDay')}</dt>
          <dd>
            {entry.expiresOn === null
              ? tRelationship('noEnd')
              : format.dateTime(calendarDay(entry.expiresOn), 'calendar')}
          </dd>
        </dl>
        <ChangeAccessButton />
      </div>
    </RecordSection>
  );
}
