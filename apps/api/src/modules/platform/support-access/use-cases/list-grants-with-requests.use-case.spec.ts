import { SUPPORT_ACCESS_WITH_REQUEST_MS } from '@api/contracts/support-access-grants.port';
import type {
  SupportAccessLogReader,
  SupportAccessLogRequestRecord,
} from '../interfaces/support-access-log-reader.interface';
import { ListGrantsWithRequests } from './list-grants-with-requests.use-case';

const MINUTE = 60 * 1000;
const start = new Date('2026-12-02T09:00:00.000Z');

const given = (id: string, minutesAfterStart: number): SupportAccessLogRequestRecord => ({
  id,
  organizationId: 'organization-1',
  organizationName: 'Lactate SRL',
  requesterId: 'member-1',
  requesterEmail: 'owner@lactate.md',
  origin: 'support_request',
  report: { id: 'report-1', entityName: null, fiscalYear: null },
  ticketReference: `SR-${id}`,
  reason: null,
  requestedAt: new Date(start.getTime() + minutesAfterStart * MINUTE),
});

describe('ListGrantsWithRequests (task 238; A-07’s Granted with a request)', () => {
  it('asks for a grant’s 24 hours back and keeps only the ones still running', async () => {
    const asked: unknown[] = [];
    const now = new Date(start.getTime() + 10 * MINUTE);
    const reader: SupportAccessLogReader = {
      list: () => Promise.reject(new Error('not read here')),
      grantsWithRequests: (read) => {
        asked.push(read);
        return Promise.resolve({
          requests: [given('running', 5), given('ended', 1)],
          decisions: [
            {
              requestId: 'ended',
              kind: 'end',
              actorId: 'member-1',
              actorRealm: 'organization',
              actorEmail: null,
              occurredAt: new Date(start.getTime() + 2 * MINUTE),
            },
          ],
          accesses: [],
          total: 2,
        });
      },
    };

    const running = await new ListGrantsWithRequests(reader, () => now).execute({ operatorId: 'operator-3' });

    expect(asked).toEqual([
      { requesterId: 'operator-3', since: new Date(now.getTime() - SUPPORT_ACCESS_WITH_REQUEST_MS) },
    ]);
    expect(running.map((entry) => entry.id)).toEqual(['running']);
    expect(running[0]).toMatchObject({ organizationName: 'Lactate SRL', state: 'active' });
  });
});
