'use client';

import { RecordAside } from '@easyesg/ui';
import { ENTITY_STATUS, type ReportingEntity } from '@easyesg/contracts';
import type { EntityPeriod } from '../../tools/entity-periods';
import { EntityArchive } from './entity-archive';
import { EntityHistory } from './entity-history';
import { EntityPeriods } from './entity-periods';

/**
 * The stored record's side column (`design_spec.md` S-13; task 288's one card) — its periods, its change history, and
 * the archive while there is one to make.
 */
export function EntityAside({
  entity,
  periods,
  onArchiveRequestedAction,
}: {
  readonly entity: ReportingEntity;
  readonly periods: readonly EntityPeriod[] | null;
  readonly onArchiveRequestedAction: () => void;
}) {
  return (
    <RecordAside>
      <EntityPeriods entityId={entity.id} periods={periods} />
      <EntityHistory entityId={entity.id} name={entity.name} />
      {entity.status === ENTITY_STATUS.ARCHIVED ? null : (
        <EntityArchive onArchiveRequestedAction={onArchiveRequestedAction} />
      )}
    </RecordAside>
  );
}
