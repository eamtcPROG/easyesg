import type { NotificationPort, RaiseNotificationCommand } from '@api/contracts/notification.port';
import type { TenantWork } from '@api/contracts/tenant-work.port';
import type { RelationshipChange } from '../interfaces/relationship-announcements.interface';
import type { RelationshipNoticeParties, RelationshipNoticeParty } from '../interfaces/relationship-notice-parties.interface';
import { CLIENT_ID, FIRM_ID } from '../testing/advisor.fakes';
import { NotifyRelationshipChange } from './notify-relationship-change.use-case';

/**
 * The organization each step runs bound to — what `TENANT_WORK` binds, and the only one a party read or a raise may
 * see. A raise outside a unit, or a party read for an organization it is not bound to, is the D-15 breach this guards.
 */
class BoundWork implements TenantWork {
  bound: string | null = null;
  readonly units: string[] = [];

  async inOrganization<T>(scope: { readonly organizationId: string }, work: () => Promise<T>): Promise<T> {
    this.units.push(scope.organizationId);
    this.bound = scope.organizationId;
    try {
      return await work();
    } finally {
      this.bound = null;
    }
  }
}

class BoundParties implements RelationshipNoticeParties {
  constructor(
    private readonly work: BoundWork,
    private readonly parties: Readonly<Record<string, RelationshipNoticeParty>>,
  ) {}

  bound(): Promise<RelationshipNoticeParty | null> {
    if (this.work.bound === null) throw new Error('read with no organization bound');
    return Promise.resolve(this.parties[this.work.bound] ?? null);
  }
}

class RecordingNotifications implements NotificationPort {
  readonly raised: (RaiseNotificationCommand & { boundTo: string | null })[] = [];

  constructor(private readonly work: BoundWork) {}

  raise(command: RaiseNotificationCommand): Promise<{ notificationId: string }> {
    this.raised.push({ ...command, boundTo: this.work.bound });
    return Promise.resolve({ notificationId: `n-${this.raised.length}` });
  }

  cancel(): Promise<void> {
    return Promise.resolve();
  }
}

const FIRM: RelationshipNoticeParty = { name: 'Consultanță Verde SRL', administrators: ['firm-admin'] };
const CLIENT: RelationshipNoticeParty = { name: 'Brutăria Lina SRL', administrators: ['client-admin-1', 'client-admin-2'] };

const change = (overrides: Partial<RelationshipChange> = {}): RelationshipChange => ({
  relationshipId: 'relationship-1',
  firmOrganizationId: FIRM_ID,
  clientOrganizationId: CLIENT_ID,
  notice: 'granted',
  expiresOn: { date: '2026-12-31', timezone: 'Europe/Chisinau' },
  daysRemaining: 0,
  ...overrides,
});

const build = (parties: Readonly<Record<string, RelationshipNoticeParty>> = { [FIRM_ID]: FIRM, [CLIENT_ID]: CLIENT }) => {
  const work = new BoundWork();
  const notifications = new RecordingNotifications(work);
  const notify = new NotifyRelationshipChange(work, new BoundParties(work, parties), notifications);
  return { notify, notifications, work };
};

describe('NotifyRelationshipChange (task 121.1; FR-203, UC-211)', () => {
  it('tells the firm’s administrators of a grant, in the firm, naming the client and the last day', async () => {
    const { notify, notifications } = build();
    await notify.execute({ change: change(), occurrence: 'job-1' });
    expect(notifications.raised).toEqual([
      {
        categoryKey: 'advisor.relationship',
        organizationId: FIRM_ID,
        boundTo: FIRM_ID,
        recipientUserIds: ['firm-admin'],
        subjectRef: 'advisor-relationship/relationship-1/granted/job-1',
        deepLink: '/clients',
        params: {
          notice: 'granted',
          side: 'firm',
          firmName: 'Consultanță Verde SRL',
          clientName: 'Brutăria Lina SRL',
          hasLastDay: 'yes',
          lastDay: { calendarDate: '2026-12-31' },
          daysRemaining: 0,
        },
      },
    ]);
  });

  it('tells every administrator of the client of a request, in the client, with its review open and no last day', async () => {
    const { notify, notifications } = build();
    await notify.execute({ change: change({ notice: 'requested', expiresOn: null }), occurrence: 'job-2' });
    expect(notifications.raised).toMatchObject([
      {
        organizationId: CLIENT_ID,
        boundTo: CLIENT_ID,
        recipientUserIds: ['client-admin-1', 'client-admin-2'],
        deepLink: '/organization/users/advisors?panel=review&relationship=relationship-1',
        params: { notice: 'requested', side: 'client', hasLastDay: 'no', lastDay: '' },
      },
    ]);
  });

  it('tells both sides of an expiring grant, each in its own organization, with the days left', async () => {
    const { notify, notifications } = build();
    await notify.execute({ change: change({ notice: 'expiring', daysRemaining: 14 }), occurrence: 'job-3' });
    expect(notifications.raised.map((raise) => [raise.boundTo, raise.organizationId, raise.params?.side])).toEqual([
      [CLIENT_ID, CLIENT_ID, 'client'],
      [FIRM_ID, FIRM_ID, 'firm'],
    ]);
    expect(notifications.raised.map((raise) => raise.params?.daysRemaining)).toEqual([14, 14]);
    // The grant still runs, so the client's opens on the firm's own page, where its last day is changed.
    expect(notifications.raised.map((raise) => raise.deepLink)).toEqual(['/organization/users/advisors/relationship-1', '/clients']);
  });

  it('reads each side bound to itself, never across', async () => {
    const { notify, work } = build();
    await notify.execute({ change: change({ notice: 'expired' }), occurrence: 'job-4' });
    expect(work.units).toEqual([FIRM_ID, CLIENT_ID, CLIENT_ID, FIRM_ID]);
  });

  it('keys each occurrence apart, so a second grant is its own notice and a retry the same one', async () => {
    const { notify, notifications } = build();
    await notify.execute({ change: change(), occurrence: 'job-1' });
    await notify.execute({ change: change(), occurrence: 'job-1' });
    await notify.execute({ change: change(), occurrence: 'job-5' });
    expect(notifications.raised.map((raise) => raise.subjectRef)).toEqual([
      'advisor-relationship/relationship-1/granted/job-1',
      'advisor-relationship/relationship-1/granted/job-1',
      'advisor-relationship/relationship-1/granted/job-5',
    ]);
  });

  it('tells nothing where a side is gone, and skips a side with no administrator', async () => {
    const gone = build({ [FIRM_ID]: FIRM });
    await gone.notify.execute({ change: change({ notice: 'expired' }), occurrence: 'job-6' });
    expect(gone.notifications.raised).toEqual([]);

    const unadministered = build({ [FIRM_ID]: FIRM, [CLIENT_ID]: { ...CLIENT, administrators: [] } });
    await unadministered.notify.execute({ change: change({ notice: 'expired' }), occurrence: 'job-7' });
    expect(unadministered.notifications.raised.map((raise) => raise.organizationId)).toEqual([FIRM_ID]);
  });
});
