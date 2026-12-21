import { TextLink } from '@easyesg/ui';
import type { AccountMembership } from '@easyesg/contracts';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { FILING_STEP, filingStepOf } from '../../../tools/filing-step';
import type { OverviewRow } from '../../../tools/overview';
import { FilingBarred } from '../shared/filing-barred';
import { OVERVIEW_MESSAGES } from '../shared/overview-messages';

/**
 * What an attention item's sentence ends in (task 255): the filing's next step as a link in the sentence, or why there is
 * none. The item's title names the filing, so the link does not repeat it. `tools/filing-step.ts` decides which.
 */
export async function FilingWay({
  row,
  membership,
}: {
  readonly row: OverviewRow;
  readonly membership: AccountMembership | null;
}) {
  const step = filingStepOf({ row, membership });
  if (step === null) return null;
  if (!('href' in step)) return <FilingBarred kind={step.kind} />;

  const t = await getTranslations(OVERVIEW_MESSAGES);
  return (
    <TextLink asChild>
      <Link href={step.href}>{step.kind === FILING_STEP.OPEN ? t('open') : t('start')}</Link>
    </TextLink>
  );
}
