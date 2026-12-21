import { RecordAside, RecordAsideSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';

/** What support can do once let in, when it stops, and that all of it is on the list beside this. */
export function SupportAside() {
  const t = useTranslations(`${SUPPORT_GRANTS_MESSAGES}.how`);
  return (
    <RecordAside>
      <RecordAsideSection id="how-support-access-works" heading={t('heading')}>
        <p>{t('readOnly')}</p>
        <p>{t('ends')}</p>
        <p>{t('listed')}</p>
      </RecordAsideSection>
    </RecordAside>
  );
}
