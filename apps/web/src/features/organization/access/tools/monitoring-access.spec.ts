import type { ClientReportRequest, MonitoringAccessEntry } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { legalDate } from '@/lib/legal-date';
import { monitoringGrantRequest, namingSubject, requestCounts } from './monitoring-access';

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

  it('finds an open request of the access it is asked about, with the organization’s name', () => {
    const granted = entry('active', [request('q-1'), request('q-2')]);
    expect(namingSubject({ entry: granted, requestId: 'q-2' })).toEqual({
      monitorName: 'Banca Verde SA',
      request: request('q-2'),
    });
  });

  it('finds nothing for no request, and nothing for one that is not among them', () => {
    const granted = entry('active', [request('q-1')]);
    expect(namingSubject({ entry: granted, requestId: null })).toBeNull();
    expect(namingSubject({ entry: granted, requestId: 'q-404' })).toBeNull();
  });

  it('counts what was asked for, and what a report was named for (task 289)', () => {
    const report = { reportId: 'r-1', entityName: 'Livada de Aur', fiscalYear: 2026, scope: 'basic' } as const;
    expect(requestCounts(entry('active', []))).toEqual({ asked: 0, named: 0 });
    expect(
      requestCounts(entry('active', [request('q-1'), { ...request('q-2'), namedReport: report }, request('q-3')])),
    ).toEqual({ asked: 3, named: 1 });
  });
});
