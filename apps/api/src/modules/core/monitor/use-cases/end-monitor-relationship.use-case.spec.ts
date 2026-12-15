import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import { MonitorRelationshipNotFoundError, MonitorStateConflictError } from '../errors/monitor.errors';
import { MONITORING_NOTICE } from '@api/contracts/monitoring-notice';
import {
  FakeMonitorRelationshipStore,
  FakeMonitoringAnnouncements,
  MONITOR_ID,
  aMonitorRelationship,
} from '../testing/monitor.fakes';
import { EndMonitorRelationship } from './end-monitor-relationship.use-case';

const ADMIN = '00000000-0000-0000-0000-00000000a001';

/** UC-220 (FR-217). */
describe('EndMonitorRelationship (UC-220)', () => {
  const build = (rows = [aMonitorRelationship()], type = 'monitor') => {
    const store = new FakeMonitorRelationshipStore(rows);
    const announcements = new FakeMonitoringAnnouncements();
    return {
      store,
      announcements,
      useCase: new EndMonitorRelationship(
        new FakeOrganizationStore(anOrganization({ id: MONITOR_ID, type })),
        store,
        announcements,
      ),
    };
  };

  it.each([RELATIONSHIP_STATE.PENDING, RELATIONSHIP_STATE.ACTIVE])('ends a %s relationship', async (state) => {
    const { useCase } = build([aMonitorRelationship({ state })]);

    expect((await useCase.execute({ relationshipId: 'relationship-1', accountId: ADMIN })).state).toBe(RELATIONSHIP_STATE.ENDED);
  });

  it('withdraws a waiting request, which names no client, telling nobody (task 251.1)', async () => {
    const { useCase, announcements } = build([aMonitorRelationship({ clientOrganizationId: null, invitedEmail: 'ana@cascaval.md' })]);

    expect((await useCase.execute({ relationshipId: 'relationship-1', accountId: ADMIN })).state).toBe(RELATIONSHIP_STATE.ENDED);
    expect(announcements.changes).toEqual([]);
  });

  it('tells the monitor’s other people of the ending, the Administrator who ended it excepted (FR-228 AC-3)', async () => {
    const { useCase, announcements } = build([aMonitorRelationship({ state: RELATIONSHIP_STATE.ACTIVE })]);

    await useCase.execute({ relationshipId: 'relationship-1', accountId: ADMIN });
    expect(announcements.changes).toEqual([
      expect.objectContaining({ notice: MONITORING_NOTICE.ENDED, relationshipId: 'relationship-1', monitorOrganizationId: MONITOR_ID, actorAccountId: ADMIN }),
    ]);
  });

  it.each([RELATIONSHIP_STATE.ENDED, RELATIONSHIP_STATE.DECLINED, RELATIONSHIP_STATE.REVOKED, RELATIONSHIP_STATE.EXPIRED])(
    'refuses a relationship already %s (409)',
    async (state) => {
      const { useCase } = build([aMonitorRelationship({ state })]);

      await expect(useCase.execute({ relationshipId: 'relationship-1', accountId: ADMIN })).rejects.toBeInstanceOf(MonitorStateConflictError);
    },
  );

  it('answers 404 for a relationship that is not the monitor’s', async () => {
    const { useCase } = build();

    await expect(useCase.execute({ relationshipId: 'elsewhere', accountId: ADMIN })).rejects.toBeInstanceOf(MonitorRelationshipNotFoundError);
  });

  it('refuses an organization that is not a monitor (403)', async () => {
    const { useCase } = build(undefined, 'advisor');

    await expect(useCase.execute({ relationshipId: 'relationship-1', accountId: ADMIN })).rejects.toBeInstanceOf(InsufficientRoleError);
  });
});
