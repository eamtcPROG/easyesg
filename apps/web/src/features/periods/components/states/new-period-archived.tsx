import type { ReportingEntity } from '@easyesg/contracts';
import { RecordShell } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { PeriodsFrom } from '@/lib/periods-from';
import { entityPeriodsRoute } from '@/lib/routes';
import { PeriodsBreadcrumb } from '../shared/periods-breadcrumb';
import { PERIODS_MESSAGES } from '../shared/periods-messages';
import styles from '../shared/periods.module.css';
import { ArchivedEntityNotice } from './archived-entity-notice';

/**
 * S-14's create address for an archived entity (FR-20; §12.5.6's task-187 row): the statement in the form's place. Its
 * list no longer links here, but a bookmark or a stale tab still can, and a form the api would refuse with
 * `entity-archived` is a control that cannot act. Under the form's own trail, title and arrow, and with nothing to lose,
 * so no leave question — the plain link where the form takes the guarded one.
 */
export async function NewPeriodArchived({
  entity,
  from,
}: {
  readonly entity: ReportingEntity;
  readonly from: PeriodsFrom | null;
}) {
  const t = await getTranslations(`${PERIODS_MESSAGES}.record`);
  const title = t('createTitle');
  return (
    <div className={styles.record}>
      <RecordShell
        breadcrumb={<PeriodsBreadcrumb entity={entity} record={title} from={from} linkComponent={Link} />}
        back={{ href: entityPeriodsRoute(entity.id, from), label: t('back') }}
        linkComponent={Link}
        title={title}
      >
        <ArchivedEntityNotice />
      </RecordShell>
    </div>
  );
}
