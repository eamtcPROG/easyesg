import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { DECISION, type Decision } from '../../tools/migration-decision';
import type { MigrationWords } from '../../tools/migration-words';
import { MigrationHeading } from '../shared/migration-heading';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';
import { OpenReportLink } from '../shared/open-report-link';

/** What each decision is said as, once made. */
const DECIDED = { [DECISION.KEEP]: 'kept', [DECISION.PUT_BACK]: 'putBack' } as const satisfies Record<Decision, string>;

/** S-49 once decided (UC-79): which version the report now uses, in the review's place, with the way on to the report. */
export function MigrationDecided({
  decision,
  reportId,
  words,
}: {
  readonly decision: Decision;
  readonly reportId: string;
  readonly words: MigrationWords;
}) {
  const t = useTranslations(`${MIGRATION_MESSAGES}.outcome.${DECIDED[decision]}`);
  return (
    <>
      <MigrationHeading />
      <Callout intent={CALLOUT_INTENT.SUCCESS} title={t('title')} action={<OpenReportLink reportId={reportId} />}>
        {t('body', words)}
      </Callout>
    </>
  );
}
