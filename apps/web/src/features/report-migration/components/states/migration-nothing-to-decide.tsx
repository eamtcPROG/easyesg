import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { MigrationHeading } from '../shared/migration-heading';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';
import { OpenReportLink } from '../shared/open-report-link';

/**
 * S-49 with no move awaiting a decision — nothing was held, or a colleague decided first. **Met at two moments**: the
 * section finds it on arrival, since the notice that led here may be older than the decision, and the review finds it
 * when a decision is answered *already made*. So it is directive-free and not async, one statement for both.
 */
export function MigrationNothingToDecide({ reportId }: { readonly reportId: string }) {
  const t = useTranslations(`${MIGRATION_MESSAGES}.outcome.nothing`);
  return (
    <>
      <MigrationHeading />
      <Callout intent={CALLOUT_INTENT.INFO} title={t('title')} action={<OpenReportLink reportId={reportId} />}>
        {t('body')}
      </Callout>
    </>
  );
}
