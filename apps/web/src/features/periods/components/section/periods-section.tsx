import type { ReactNode } from 'react';
import { readPeriodList } from '@/server/data/periods';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { applyPeriodView, readPeriodView, takesNewPeriod, toPeriodRows } from '../../tools/periods';
import { PeriodsHeading } from '../heading/periods-heading';
import { PeriodsList } from '../list/periods-list';
import styles from '../shared/periods.module.css';
import { ArchivedEntityNotice } from '../states/archived-entity-notice';
import { PeriodsNotPermitted } from '../states/periods-not-permitted';
import { PeriodsUnreachable } from '../states/periods-unreachable';

/**
 * S-14's index region: the read, and which of §8.1's arms applies (UC-56 … UC-58; cut
 * out of the route by task 134's parent-close review). The heading takes the entity once the read answers it
 * (`PeriodsHeading` says what it draws from it); a refused or failed read draws the heading alone. The screen never
 * computes the caller's role — the writes are `@RequiresRole(ORGANIZATION_ADMINISTRATOR)`, the
 * reads are open to every member.
 */
export async function PeriodsSection({
  entityId,
  searchParams,
}: {
  readonly entityId: string;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read] = await Promise.all([searchParams, readPeriodList(entityId)]);
  const view = readPeriodView(query);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    body = <PeriodsNotPermitted />;
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = <PeriodsUnreachable />;
  } else {
    body = (
      <>
        {/* FR-20 (task 187): an archived entity takes no new period, so the list offers none and this says why, once. */}
        {takesNewPeriod(read.entity) ? null : <ArchivedEntityNotice />}
        <PeriodsList
          // The two fields the list asks of it: the rest of the record — its sites, its contact — has no reader here.
          entity={{ id: read.entity.id, status: read.entity.status }}
          page={applyPeriodView({ rows: toPeriodRows(read.periods), view })}
          view={view}
        />
      </>
    );
  }

  return (
    <div className={styles.screen} data-sunken-ground>
      <PeriodsHeading entity={read.status === TENANT_READ.READY ? read.entity : null} from={view.from} />
      {body}
    </div>
  );
}
