import { RecordAside, RecordAsideSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/** What an administrator needs to know before answering a bank or a buyer: it reads what is named, and is seen doing it. */
export function MonitoringAside() {
  const t = useTranslations(`${MONITOR_ACCESS_MESSAGES}.how`);
  return (
    <RecordAside>
      <RecordAsideSection id="how-monitoring-works" heading={t('heading')}>
        <p>{t('body')}</p>
        <p>{t('record')}</p>
      </RecordAsideSection>
    </RecordAside>
  );
}
