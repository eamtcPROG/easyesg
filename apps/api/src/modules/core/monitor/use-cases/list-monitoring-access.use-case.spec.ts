import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { CLIENT_ID, FakeMonitorWorld, FakeMonitoringAccessStore, MONITOR_ID, aMonitoringAccess } from '../testing/monitor.fakes';
import { ListMonitoringAccess } from './list-monitoring-access.use-case';

const NOW = new Date('2026-12-03T10:00:00.000Z');
const SECOND_MONITOR = '00000000-0000-0000-0000-0000000000b2';
const officer = { displayName: 'Ana Rusu', email: 'ana@bank.test' };
const side = (monitorName: string) => ({ monitorName, requester: officer, openers: [officer] });

const list = (store: FakeMonitoringAccessStore, world: FakeMonitorWorld) =>
  new ListMonitoringAccess(store, world.work, world.reads, () => NOW).execute({ organizationId: CLIENT_ID });

describe('ListMonitoringAccess (task 246.1; FR-220, UC-224)', () => {
  it('lists pending, then active, then declined, reading each monitor inside its own scope', async () => {
    const store = new FakeMonitoringAccessStore([
      aMonitoringAccess({ id: 'declined', state: RELATIONSHIP_STATE.DECLINED }),
      aMonitoringAccess({ id: 'active', state: RELATIONSHIP_STATE.ACTIVE, monitorOrganizationId: SECOND_MONITOR }),
      aMonitoringAccess({ id: 'pending' }),
    ]);
    const world = new FakeMonitorWorld({ [MONITOR_ID]: side('Banca Verde'), [SECOND_MONITOR]: side('Agro Credit') });
    const entries = await list(store, world);
    expect(entries.map((entry) => entry.access.id)).toEqual(['pending', 'active', 'declined']);
    expect(world.entered).toEqual([MONITOR_ID, SECOND_MONITOR, MONITOR_ID]);
  });

  it('names the officers able to open only for granted access (AC-1)', async () => {
    const store = new FakeMonitoringAccessStore([
      aMonitoringAccess({ id: 'pending' }),
      aMonitoringAccess({ id: 'active', state: RELATIONSHIP_STATE.ACTIVE }),
    ]);
    const world = new FakeMonitorWorld({ [MONITOR_ID]: side('Banca Verde') });
    const entries = await list(store, world);
    expect(entries.map((entry) => entry.monitor.openers.length)).toEqual([0, 1]);
    expect(world.asked.map((asked) => asked.withOpeners)).toEqual([false, true]);
  });

  it('leaves out a grant past its last day, which reads expired, and enters no monitor for it', async () => {
    const store = new FakeMonitoringAccessStore([
      aMonitoringAccess({
        state: RELATIONSHIP_STATE.ACTIVE,
        expiresOn: { date: '2026-12-02', timezone: 'Europe/Chisinau' },
      }),
    ]);
    const world = new FakeMonitorWorld({ [MONITOR_ID]: side('Banca Verde') });
    await expect(list(store, world)).resolves.toEqual([]);
    expect(world.entered).toEqual([]);
  });

  it('leaves out revoked access (AC-3)', async () => {
    const store = new FakeMonitoringAccessStore([aMonitoringAccess({ state: RELATIONSHIP_STATE.REVOKED })]);
    await expect(list(store, new FakeMonitorWorld())).resolves.toEqual([]);
  });
});
