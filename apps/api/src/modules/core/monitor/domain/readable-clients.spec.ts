import type { MonitorClientPath } from '../models/monitor-entry.model';
import { readableClients } from './readable-clients';

const NOW = new Date('2026-12-08T10:00:00Z');

const path = (over: Partial<MonitorClientPath> & { readonly state?: MonitorClientPath['relationship']['state']; readonly changed?: string }): MonitorClientPath => ({
  clientOrganizationId: over.clientOrganizationId ?? 'lina',
  relationshipId: over.relationshipId ?? 'rel-1',
  monitorOrganizationId: over.monitorOrganizationId ?? 'bank',
  monitorName: over.monitorName ?? 'Banca Verde',
  monitorRole: over.monitorRole ?? 'viewer',
  inAssignment: over.inAssignment ?? true,
  relationship: {
    state: over.state ?? 'active',
    expiresOn: null,
    stateChangedAt: new Date(over.changed ?? '2026-11-01T00:00:00Z'),
    clientName: over.relationship?.clientName ?? 'Brutăria Lina',
  },
  namedReportIds: over.namedReportIds ?? ['r-1'],
});

describe('readableClients (task 248.1)', () => {
  it('lists a client the person may read, named by its latest readable relationship and its monitor', () => {
    expect(readableClients({ paths: [path({})], listed: new Set(), now: NOW })).toEqual([
      {
        clientOrganizationId: 'lina',
        clientName: 'Brutăria Lina',
        monitors: [{ organizationId: 'bank', organizationName: 'Banca Verde' }],
        relationshipId: 'rel-1',
        grantedAt: new Date('2026-11-01T00:00:00Z'),
      },
    ]);
  });

  it('lists no client the switch would refuse: none named, outside the assignment, or not active', () => {
    const paths = [
      path({ clientOrganizationId: 'a', namedReportIds: [] }),
      path({ clientOrganizationId: 'b', inAssignment: false }),
      path({ clientOrganizationId: 'c', state: 'revoked' }),
    ];
    expect(readableClients({ paths, listed: new Set(), now: NOW })).toEqual([]);
  });

  it('leaves out a client already listed — a membership or a firm’s client wins', () => {
    expect(readableClients({ paths: [path({})], listed: new Set(['lina']), now: NOW })).toEqual([]);
  });

  it('names every monitor a client is read through, once per client', () => {
    const listed = readableClients({
      paths: [
        path({ monitorOrganizationId: 'z', monitorName: 'Zeta', relationshipId: 'rel-z' }),
        path({ monitorOrganizationId: 'a', monitorName: 'Alfa', relationshipId: 'rel-a', changed: '2026-12-01T00:00:00Z' }),
      ],
      listed: new Set(),
      now: NOW,
    });
    expect(listed).toHaveLength(1);
    expect(listed[0].monitors.map((monitor) => monitor.organizationName)).toEqual(['Alfa', 'Zeta']);
    expect(listed[0].relationshipId).toBe('rel-a');
  });
});
