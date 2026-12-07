import type { ClientReportRequest, MonitoringAccessEntry } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { legalDate } from '@/lib/legal-date';
import { monitoringGrantRequest, namingSubject } from './monitoring-access';

describe('monitoringGrantRequest (task 246.2)', () => {
  it('sends no end when no last day is set, and the day in the reporter’s zone when one is', () => {
    expect(monitoringGrantRequest({ lastDay: '' })).toEqual({ expiresOn: null });
    expect(monitoringGrantRequest({ lastDay: '2027-03-31' })).toEqual({ expiresOn: legalDate('2027-03-31') });
  });
});

describe('namingSubject (task 247.2)', () => {
  const request = (id: string): ClientReportRequest => ({
    id,
    fiscalYear: 2026,
    scope: 'basic',
    dueDate: { date: '2027-04-30', timezone: 'Europe/Chisinau' },
    requestedAt: 0,
    namedReportId: null,
    namedAt: null,
    namedReport: null,
    answering: [],
  });
  const entry = (state: MonitoringAccessEntry['state'], requests: ClientReportRequest[]): MonitoringAccessEntry => ({
    id: `r-${state}`,
    monitorOrganizationId: 'm-1',
    state,
    expiresOn: null,
    declineReason: null,
    requestedAt: 0,
    stateChangedAt: 0,
    monitorName: 'Banca Verde SA',
    requester: null,
    openers: [],
    requests,
  });

  it('finds an open request of a granted monitor, with the monitor’s name', () => {
    const entries = [entry('pending', []), entry('active', [request('q-1'), request('q-2')])];
    expect(namingSubject({ entries, requestId: 'q-2' })).toEqual({ monitorName: 'Banca Verde SA', request: request('q-2') });
  });

  it('finds nothing for no request, an unknown one, or one under access no longer granted', () => {
    const entries = [entry('declined', [request('q-9')]), entry('active', [request('q-1')])];
    expect(namingSubject({ entries, requestId: null })).toBeNull();
    expect(namingSubject({ entries, requestId: 'q-404' })).toBeNull();
    expect(namingSubject({ entries, requestId: 'q-9' })).toBeNull();
  });
});
