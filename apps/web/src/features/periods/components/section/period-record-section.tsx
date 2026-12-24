import { getTimeZone } from 'next-intl/server';
import { todayIn } from '@/lib/legal-date';
import { PERIODS_FROM_PARAM, readPeriodsFrom } from '@/lib/periods-from';
import { readPeriodRecord } from '@/server/data/periods';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { yearOfDay } from '../../tools/period-fields';
import { PeriodRecordForm } from '../form/period-record-form';
import { PeriodsHeading } from '../heading/periods-heading';
import styles from '../shared/periods.module.css';
import { PeriodsNotPermitted } from '../states/periods-not-permitted';
import { PeriodsUnreachable } from '../states/periods-unreachable';

/**
 * S-14's record for one period (UC-56 … UC-58; cut out of the route by task 137, `shell-composes-only`): the read, and
 * which of §8.1's arms applies — refused or unreachable, under the list's heading as its own arms are, or the record,
 * its entity named in the trail above it.
 *
 * **The reopenings are read with the period rather than behind a disclosure**: UX-72 requires an amendment to look
 * like an amendment, and one that has to be opened to be seen is one a reader can miss. The read-only state is the
 * form's, because it is the form's controls that stop taking input.
 */
export async function PeriodRecordSection({
  entityId,
  periodId,
  searchParams,
}: {
  readonly entityId: string;
  readonly periodId: string;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, timeZone] = await Promise.all([
    searchParams,
    readPeriodRecord({ entityId, periodId }),
    getTimeZone(),
  ]);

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

  return (
    <div className={styles.screen} data-sunken-ground>
      <PeriodRecordForm
        entity={{ id: read.entity.id, name: read.entity.name }}
        period={read.period}
        reopenings={read.reopenings}
        currentYear={yearOfDay(todayIn(timeZone, new Date()))}
        takenYears={read.takenYears}
        // Where the reader came from, so the way back to the list still leads on to it (`periods-from.ts`).
        from={readPeriodsFrom(query[PERIODS_FROM_PARAM])}
      />
    </div>
  );
}
