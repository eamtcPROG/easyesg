import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import { REPORT_SCOPE } from '@api/modules/core/disclosure/models/report.model';
import type { ReportRequest } from '../models/report-request.model';
import { isOpenRequest } from './request-listing';

const now = new Date('2026-12-07T10:00:00.000Z');
const request = (overrides: Partial<ReportRequest> = {}): ReportRequest => ({
  id: 'request',
  monitorOrganizationId: 'monitor',
  relationshipId: 'relationship',
  clientOrganizationId: 'client',
  clientName: 'Client',
  fiscalYear: 2026,
  scope: REPORT_SCOPE.BASIC,
  dueDate: { date: '2027-04-30', timezone: 'Europe/Chisinau' },
  requestedBy: null,
  requestedAt: now,
  named: null,
  withdrawnAt: null,
  relationship: { state: RELATIONSHIP_STATE.ACTIVE, expiresOn: null },
  ...overrides,
});

describe('isOpenRequest (task-247 row (c))', () => {
  it('is open under an active relationship with no last day', () => {
    expect(isOpenRequest({ request: request(), now })).toBe(true);
  });

  it('is open on the relationship’s last day, which is included', () => {
    const relationship = { state: RELATIONSHIP_STATE.ACTIVE, expiresOn: { date: '2026-12-07', timezone: 'Europe/Chisinau' } };
    expect(isOpenRequest({ request: request({ relationship }), now })).toBe(true);
  });

  it('is closed once the last day has passed, before the night records it', () => {
    const relationship = { state: RELATIONSHIP_STATE.ACTIVE, expiresOn: { date: '2026-12-06', timezone: 'Europe/Chisinau' } };
    expect(isOpenRequest({ request: request({ relationship }), now })).toBe(false);
  });

  it('is closed under a revoked or ended relationship', () => {
    for (const state of [RELATIONSHIP_STATE.REVOKED, RELATIONSHIP_STATE.ENDED, RELATIONSHIP_STATE.EXPIRED]) {
      expect(isOpenRequest({ request: request({ relationship: { state, expiresOn: null } }), now })).toBe(false);
    }
  });

  it('is closed once withdrawn', () => {
    expect(isOpenRequest({ request: request({ withdrawnAt: now }), now })).toBe(false);
  });
});
