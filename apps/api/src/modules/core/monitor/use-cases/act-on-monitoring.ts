import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import { ACT_REFUSAL, RELATIONSHIP_TRANSITIONS, actRefusal, type RelationshipAct } from '@api/modules/core/advisor/domain/relationship-transition';
import { MonitorRelationshipNotFoundError, MonitorStateConflictError } from '../errors/monitor.errors';
import type { MonitoringNotice } from '@api/contracts/monitoring-notice';
import type { MonitoringAnnouncements } from '../interfaces/monitoring-announcements.interface';
import type { MonitoringAccessStore } from '../interfaces/monitoring-access-store.interface';
import type { MonitoringAccess } from '../models/monitoring-access.model';
import { changeOfRelationship } from '../domain/request-change';

/**
 * The shape the client's three acts share (task 246.1; FR-218, FR-219): read the monitoring relationship the bound
 * organization is a side of, refuse the wrong side (403 `insufficient-role` — the monitor attempting a client's act) and
 * a state the act does not start from (409), then settle it under the same guard, so the loser of two racing acts is
 * refused rather than applied over the winner.
 *
 * **The advisor's transition table, read with the monitor as the firm's side**: the six states and who moves them are
 * carried over whole (the monitoring row's assumption (a)), so *there is no path by which a monitor attaches itself*
 * (D-17) is the same table. **And it announces what was settled on the same transaction** (task 251.1; FR-228 behaviour
 * 2): the monitor is told of the grant, the decline or the revocation, and a refused act tells nobody.
 */
export const actOnMonitoring = async (input: {
  readonly store: MonitoringAccessStore;
  readonly announcements: MonitoringAnnouncements;
  /** What the monitor is told — the act's own notice. */
  readonly notice: MonitoringNotice;
  readonly relationshipId: string;
  readonly organizationId: string;
  readonly act: RelationshipAct;
  /** Runs after the side and the state are admitted and before the write — a grant's validation. */
  readonly admit?: () => Promise<void> | void;
  readonly write?: Pick<Parameters<MonitoringAccessStore['settle']>[0], 'grant' | 'declineReason'>;
}): Promise<MonitoringAccess> => {
  const access = await input.store.find({ id: input.relationshipId });
  if (access === null) throw new MonitorRelationshipNotFoundError();

  const refusal = actRefusal({
    relationship: {
      firmOrganizationId: access.monitorOrganizationId,
      clientOrganizationId: access.clientOrganizationId,
      state: access.state,
    },
    act: input.act,
    organizationId: input.organizationId,
  });
  if (refusal === ACT_REFUSAL.WRONG_SIDE) throw new InsufficientRoleError();
  if (refusal === ACT_REFUSAL.STATE) throw new MonitorStateConflictError();

  await input.admit?.();

  const transition = RELATIONSHIP_TRANSITIONS[input.act];
  const settled = await input.store.settle({ id: access.id, from: transition.from, to: transition.to, ...input.write });
  if (settled === null) throw new MonitorStateConflictError();
  await input.announcements.announce(
    changeOfRelationship({
      notice: input.notice,
      relationshipId: settled.id,
      monitorOrganizationId: settled.monitorOrganizationId,
      clientOrganizationId: settled.clientOrganizationId,
    }),
  );
  return settled;
};
