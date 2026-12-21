import { RecordAsideSection } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import { GenerateCodeButton } from './generate-code-button';

/** The other way a firm finds this organization (task 119.5): a code in the place of an administrator's address. */
export function AccessCodeSection() {
  const t = useTranslations(`${ADVISOR_ACCESS_MESSAGES}.codeCard`);
  return (
    <RecordAsideSection id="advisor-access-code" heading={t('heading')} action={<GenerateCodeButton />}>
      <p>{t('body')}</p>
    </RecordAsideSection>
  );
}
