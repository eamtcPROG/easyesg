import { RELATIONSHIP_STATE } from '../models/advisor-relationship.model';
import type { AdvisorClientPath } from '../models/advisor-entry.model';
import { enterableClients } from './enterable-clients';

const NOW = new Date('2026-12-03T10:00:00.000Z');
const ZONE = 'Europe/Chisinau';

const path = (overrides: Partial<AdvisorClientPath> & { state?: AdvisorClientPath['relationship']['state'] } = {}): AdvisorClientPath => {
  const { state = RELATIONSHIP_STATE.ACTIVE, ...rest } = overrides;
  return {
    relationshipId: 'r1',
    clientOrganizationId: 'client-1',
    clientName: 'Brutăria Lina',
    firmOrganizationId: 'firm-1',
    firmName: 'Contabil Plus',
    firmRole: 'organization_administrator',
    inStaffScope: false,
    relationship: {
      state,
      entityScope: ['e1'],
      expiresOn: null,
      stateChangedAt: new Date('2026-11-01T09:00:00.000Z'),
      clientName: 'Brutăria Lina',
    },
    ...rest,
  };
};

describe('enterableClients (task 118.2)', () => {
  it('lists a client the person may enter, with the carried role, the firm and the grant', () => {
    expect(enterableClients({ paths: [path()], memberOf: new Set(), now: NOW })).toEqual([
      {
        clientOrganizationId: 'client-1',
        clientName: 'Brutăria Lina',
        role: 'editor',
        firms: [{ organizationId: 'firm-1', organizationName: 'Contabil Plus' }],
        relationshipId: 'r1',
        grantedAt: new Date('2026-11-01T09:00:00.000Z'),
      },
    ]);
  });

  it('leaves out a client the entry would refuse: waiting, closed, run out, or outside the staff scope', () => {
    const refused = [
      path({ clientOrganizationId: 'c-pending', state: RELATIONSHIP_STATE.PENDING }),
      path({ clientOrganizationId: 'c-revoked', state: RELATIONSHIP_STATE.REVOKED }),
      path({
        clientOrganizationId: 'c-run-out',
        relationship: { ...path().relationship, expiresOn: { date: '2026-12-01', timezone: ZONE } },
      }),
      path({ clientOrganizationId: 'c-unscoped', firmRole: 'editor', inStaffScope: false }),
    ];
    expect(enterableClients({ paths: refused, memberOf: new Set(), now: NOW })).toEqual([]);
  });

  it('lists a staff member’s scoped client with the role their firm role carries', () => {
    const [client] = enterableClients({ paths: [path({ firmRole: 'viewer', inStaffScope: true })], memberOf: new Set(), now: NOW });
    expect(client.role).toBe('viewer');
  });

  it('leaves out a client the person is a direct member of — the membership wins', () => {
    expect(enterableClients({ paths: [path()], memberOf: new Set(['client-1']), now: NOW })).toEqual([]);
  });

  it('names every firm a client is reached through, and takes the latest grant', () => {
    const [client] = enterableClients({
      paths: [
        path({ firmOrganizationId: 'firm-2', firmName: 'Audit Nord', relationshipId: 'r2', relationship: { ...path().relationship, stateChangedAt: new Date('2026-11-20T09:00:00.000Z') } }),
        path(),
        path({ firmOrganizationId: 'firm-3', firmName: 'Unscoped', firmRole: 'editor', relationshipId: 'r3' }),
      ],
      memberOf: new Set(),
      now: NOW,
    });
    expect(client.firms.map((firm) => firm.organizationName)).toEqual(['Audit Nord', 'Contabil Plus']);
    expect(client.relationshipId).toBe('r2');
  });

  it('orders the clients by name', () => {
    const clients = enterableClients({
      paths: [path({ clientOrganizationId: 'z', clientName: 'Țesătoria' }), path({ clientOrganizationId: 'a', clientName: 'Aroma' })],
      memberOf: new Set(),
      now: NOW,
    });
    expect(clients.map((client) => client.clientName)).toEqual(['Aroma', 'Țesătoria']);
  });
});
