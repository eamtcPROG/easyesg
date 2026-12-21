import { RecordAsideSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/** What an administrator needs to know before answering a firm: it can only ask, and what the answer decides. */
export function HowAdvisorAccessWorks() {
  const t = useTranslations(`${ADVISOR_ACCESS_MESSAGES}.how`);
  return (
    <RecordAsideSection id="how-advisor-access-works" heading={t('heading')}>
      <p>{t('body')}</p>
    </RecordAsideSection>
  );
}
