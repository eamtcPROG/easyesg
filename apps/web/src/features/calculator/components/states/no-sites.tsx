import { CALLOUT_INTENT, Callout, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { reportStepRoute } from '@/lib/routes';
import { StepLink } from '@/features/wizard/components/shared/step-link';
import { BASIS_MODULE } from '@/features/wizard/tools/basis-module';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';

/**
 * FR-33's precondition, unmet: the report's B1 lists no site, and every line belongs to one (§12.5.6's task-38.1 row
 * (2)). **The way on is B1, where sites are added** — named, because the reader cannot act on *add a site* without
 * knowing where that happens — and reached as any step change is, through `StepLink`.
 *
 * **A reader who cannot write is not sent to add one** (10 Dec 2026; `calculator-entry.tsx` says who): the state says
 * there is no calculation to read yet and where it will come from, with no way on.
 */
export async function NoSites({ reportId, readOnly }: { readonly reportId: string; readonly readOnly: boolean }) {
  const t = await getTranslations(CALCULATOR_MESSAGES);
  if (readOnly) {
    return (
      <Callout intent={CALLOUT_INTENT.INFO} title={t('noSites.reading.title')} action={null}>
        {t('noSites.reading.body')}
      </Callout>
    );
  }
  return (
    <Callout
      intent={CALLOUT_INTENT.INFO}
      title={t('noSites.title')}
      action={
        <TextLink asChild>
          <StepLink href={reportStepRoute({ reportId, module: BASIS_MODULE })}>{t('noSites.action')}</StepLink>
        </TextLink>
      }
    >
      {t('noSites.body')}
    </Callout>
  );
}
