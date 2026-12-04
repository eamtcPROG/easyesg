import { EmptyState } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { GenerateCodeButton } from '../heading/generate-code-button';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/**
 * *Advisor access* before any firm asked (task 119): what a firm can do here and how it finds the organization, with the
 * one action that starts it — the access code, which the region's head then does not repeat.
 */
export async function NoAdvisorAccess() {
  const t = await getTranslations(`${ADVISOR_ACCESS_MESSAGES}.empty`);
  return (
    <EmptyState title={t('title')} action={<GenerateCodeButton />}>
      {t('body')}
    </EmptyState>
  );
}
