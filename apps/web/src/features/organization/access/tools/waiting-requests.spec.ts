import { type ClientAccessEntry, type MonitoringAccessEntry } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { REQUESTER, waitingFrom, waitingRequests } from './waiting-requests';

const firm = (id: string, state: ClientAccessEntry['state']) => ({ id, state, firmName: `Firma ${id}` }) as ClientAccessEntry;
const monitor = (id: string, state: MonitoringAccessEntry['state']) =>
  ({ id, state, monitorName: `Banca ${id}` }) as MonitoringAccessEntry;

describe('waitingRequests (task 289)', () => {
  const requests = waitingRequests({
    firms: [firm('f-1', 'pending'), firm('f-2', 'active'), firm('f-3', 'pending')],
    monitors: [monitor('m-1', 'declined'), monitor('m-2', 'pending')],
  });

  it('names those that wait alone, firms first, each leading to its own dialogue', () => {
    expect(requests.map(({ name, href }) => [name, href])).toEqual([
      ['Firma f-1', '/organization/users/advisors?panel=review&relationship=f-1'],
      ['Firma f-3', '/organization/users/advisors?panel=review&relationship=f-3'],
      ['Banca m-2', '/organization/users/monitoring?panel=monitor-review&relationship=m-2'],
    ]);
  });

  it('counts each side’s for its tab', () => {
    expect(waitingFrom({ requests, requester: REQUESTER.FIRM })).toBe(2);
    expect(waitingFrom({ requests, requester: REQUESTER.MONITOR })).toBe(1);
  });
});
