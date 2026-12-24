import type { ReportingEntity } from '@easyesg/contracts';
import { PageHeading } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { PeriodsFrom } from '@/lib/periods-from';
import { PeriodsBackBar } from '../shared/periods-back-bar';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * S-14's list's heading, beneath its way back.
 *
 * **The bar waits on the read, since it names what the read answers**, so `entity` is `null` where it was refused or
 * failed and the heading stands alone — over the list's two arms and, with no period to name either, the record's and
 * the create form's.
 */
export async function PeriodsHeading({
  entity,
  from,
}: {
  readonly entity: ReportingEntity | null;
  readonly from: PeriodsFrom | null;
}) {
  const t = await getTranslations(PERIODS_MESSAGES);

  return (
    <>
      {entity === null ? null : <PeriodsBackBar entity={entity} from={from} />}
      <PageHeading title={t('title')} summary={t('lede')} />
    </>
  );
}
