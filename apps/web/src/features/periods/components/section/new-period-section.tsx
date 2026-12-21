import { getTimeZone } from 'next-intl/server';
import { todayIn } from '@/lib/legal-date';
import { PERIODS_FROM_PARAM, readPeriodsFrom } from '@/lib/periods-from';
import { readNewPeriod } from '@/server/data/periods';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { yearOfDay } from '../../tools/period-fields';
import { takesNewPeriod } from '../../tools/periods';
import { PeriodRecordForm } from '../form/period-record-form';
import { PeriodsHeading } from '../heading/periods-heading';
import styles from '../shared/periods.module.css';
import { NewPeriodArchived } from '../states/new-period-archived';
import { PeriodsNotPermitted } from '../states/periods-not-permitted';
import { PeriodsUnreachable } from '../states/periods-unreachable';

/**
 * S-14's record in its **create** mode (UC-56): the read, and which of §8.1's arms applies — refused or unreachable,
 * under the list's heading as its own arms are, the statement an archived entity gets in the form's place, or the form
 * under a trail that names its entity. The read is the entity, for the trail, and the years its periods hold, for the
 * year list (`readNewPeriod` says why).
 */
export async function NewPeriodSection({
  entityId,
  searchParams,
}: {
  readonly entityId: string;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, timeZone] = await Promise.all([searchParams, readNewPeriod(entityId), getTimeZone()]);

  if (read.status !== TENANT_READ.READY) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    if (read.status === TENANT_READ.FORBIDDEN) await redirectToChoiceIfOwed();
    return (
      <div className={styles.screen} data-sunken-ground>
        <PeriodsHeading entity={null} from={null} />
        {read.status === TENANT_READ.FORBIDDEN ? <PeriodsNotPermitted /> : <PeriodsUnreachable />}
      </div>
    );
  }

  // Where the reader came from, so the way back to the list still leads on to it (`periods-from.ts`).
  const from = readPeriodsFrom(query[PERIODS_FROM_PARAM]);
  if (!takesNewPeriod(read.entity)) return <NewPeriodArchived entity={read.entity} from={from} />;

  return (
    <div className={styles.screen} data-sunken-ground>
      {/* Chișinău's year, on the server — the configured zone (`i18n/request.ts`), never the browser's clock. */}
      <PeriodRecordForm
        entity={{ id: read.entity.id, name: read.entity.name }}
        reopenings={[]}
        currentYear={yearOfDay(todayIn(timeZone, new Date()))}
        takenYears={read.takenYears}
        from={from}
      />
    </div>
  );
}
