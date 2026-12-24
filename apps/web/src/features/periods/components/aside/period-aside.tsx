'use client';

import type { PeriodReopening, ReportingPeriod } from '@easyesg/contracts';
import { RecordAside } from '@easyesg/ui';
import { PeriodLocking } from './period-locking';
import { PeriodPriorYear } from './period-prior-year';
import { PeriodReopenings } from './period-reopenings';
import { PeriodVersions } from './period-versions';

/**
 * The stored period's side column (`design_spec.md` S-14; task 288's one card) — the versions it fixes, the year behind
 * it, what has been reopened, and the lock while there is one to make.
 */
export function PeriodAside({
  period,
  reopenings,
  onLockRequestedAction,
}: {
  readonly period: ReportingPeriod;
  readonly reopenings: readonly PeriodReopening[];
  readonly onLockRequestedAction: () => void;
}) {
  return (
    <RecordAside>
      <PeriodVersions period={period} />
      <PeriodPriorYear period={period} />
      <PeriodReopenings reopenings={reopenings} />
      {period.lockedAt == null ? <PeriodLocking onLockRequestedAction={onLockRequestedAction} /> : null}
    </RecordAside>
  );
}
