import { RELATIONSHIP_STATE, type ClientAccessEntry } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import styles from '../../styles/access.module.css';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/** How many companies a row names before it counts the rest; the firm's page lists them all. */
const NAMED = 3;

/** What a firm's grant opens, a line a company — for a waiting request, that this is chosen in answering it. */
export function AdvisorCompaniesCell({ entry }: { readonly entry: ClientAccessEntry }) {
  const t = useTranslations(ADVISOR_ACCESS_MESSAGES);

  if (entry.state === RELATIONSHIP_STATE.PENDING) return <span className={styles.muted}>{t('chosenInAnswer')}</span>;
  if (entry.entities.length === 0) return <span className={styles.muted}>{t('opensNone')}</span>;

  const rest = entry.entities.length - NAMED;
  return (
    <span className={styles.lines}>
      {entry.entities.slice(0, NAMED).map((entity) => (
        <span key={entity.id}>{entity.name}</span>
      ))}
      {rest > 0 ? <span className={styles.sub}>{t('opensMore', { count: rest })}</span> : null}
    </span>
  );
}
