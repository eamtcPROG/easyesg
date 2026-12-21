import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import type { AccountMembership } from '@easyesg/contracts';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { FILING_STEP, filingStepOf } from '../../../tools/filing-step';
import type { OverviewRow } from '../../../tools/overview';
import { FilingBarred } from '../shared/filing-barred';
import { OVERVIEW_MESSAGES } from '../shared/overview-messages';

/**
 * What a filing's row ends in (task 288): *Open*, or *Start* where the period has no report — outlined, since the page's
 * one solid button is the resume card's, and as wide as its column, so every row's ends on one edge. **Named for its
 * report to a screen reader**, which meets a column of identical words without the row the eye reads them in; the name
 * begins with the word drawn, so a reader who speaks to their computer can say what they see (WCAG 2.5.3).
 */
export async function FilingControl({
  row,
  membership,
}: {
  readonly row: OverviewRow;
  readonly membership: AccountMembership | null;
}) {
  const step = filingStepOf({ row, membership });
  if (step === null) return null;
  if (!('href' in step)) return <FilingBarred kind={step.kind} />;

  const t = await getTranslations(`${OVERVIEW_MESSAGES}.everything`);
  // A string, never a number: ICU would print `2026` as "2 026" in `ro` and `ru`.
  const filing = { entity: row.entityName, year: String(row.fiscalYear) };
  const opens = step.kind === FILING_STEP.OPEN;
  return (
    <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
      <Link href={step.href} aria-label={opens ? t('openNamed', filing) : t('startNamed', filing)}>
        {opens ? t('open') : t('start')}
      </Link>
    </Button>
  );
}
