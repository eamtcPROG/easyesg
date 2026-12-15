import type { SupportAccessRequestRecord } from '../models/support-access-request.model';
import { FakeOrganizationSupportAccessStore } from '../testing/organization-support-access-store.fake';
import { ListOrganizationSupportAccess } from './list-organization-support-access.use-case';

const MINUTE = 60 * 1000;
const start = new Date('2026-12-02T09:00:00.000Z');

const request = (id: string, minutesAfterStart: number, change: Partial<SupportAccessRequestRecord> = {}) => ({
  id,
  organizationId: 'organization-1',
  requesterId: 'operator-1',
  requesterEmail: 'ana@easyesg.md',
  origin: 'operator_request' as const,
  report: null,
  ticketReference: `SUP-${id}`,
  reason: 'why',
  requestedAt: new Date(start.getTime() + minutesAfterStart * MINUTE),
  ...change,
});

describe('ListOrganizationSupportAccess (task 238; S-16’s Support access)', () => {
  it('pages every request and grant newest first, each with its state and the reads under it alone', async () => {
    const store = new FakeOrganizationSupportAccessStore('organization-1');
    store.requests.push(
      request('asked', 1),
      request('given', 2, {
        requesterId: 'member-1',
        origin: 'support_request',
        report: { id: 'report-1', entityName: 'Lactate', fiscalYear: 2026 },
        reason: null,
      }),
      request('elsewhere', 3, { organizationId: 'organization-2' }),
    );
    store.accesses.push(
      { requestId: 'given', operatorEmail: 'mihai@easyesg.md', purpose: 'report_module', subject: 'report-1/B3', occurredAt: start },
      { requestId: 'asked', operatorEmail: 'ana@easyesg.md', purpose: 'reports', subject: null, occurredAt: start },
    );
    const list = new ListOrganizationSupportAccess(store, () => new Date(start.getTime() + 5 * MINUTE));

    const page = await list.execute({ take: 1, skip: 0 });

    expect(page.total).toBe(2);
    expect(page.entries).toHaveLength(1);
    expect(page.entries[0]).toMatchObject({ id: 'given', state: 'active', origin: 'support_request' });
    expect(page.entries[0]?.accesses).toEqual([expect.objectContaining({ operatorEmail: 'mihai@easyesg.md' })]);

    const next = await list.execute({ take: 1, skip: 1 });
    expect(next.entries[0]).toMatchObject({ id: 'asked', state: 'awaiting' });
  });
});
