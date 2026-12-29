import { REPORT_SCOPE } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { reporterTimezone } from '@/lib/legal-date';
import { creationRequest } from './creation-request';

const period = { fiscalYear: '2026', start: '2026-04-01', end: '2027-03-31', due: '2027-06-30' };
const day = (date: string) => ({ date, timezone: reporterTimezone() });
const asked = { entityId: 'e1', period, scope: REPORT_SCOPE.BASIC } as const;

describe('creationRequest', () => {
  it('names the year to open, each date with its zone, where no period holds it', () => {
    expect(creationRequest(asked)).toEqual({
      periodToOpen: {
        reportingEntityId: 'e1',
        fiscalYear: 2026,
        periodStart: day('2026-04-01'),
        periodEnd: day('2027-03-31'),
        dueDate: day('2027-06-30'),
      },
      scope: 'basic',
    });
  });

  it('sends no due date where none was given', () => {
    const request = creationRequest({ ...asked, period: { ...period, due: '' } });
    expect(request?.periodToOpen?.dueDate).toBeNull();
  });

  // Never both: the dates the form holds belong to a year nobody has opened.
  it('names the period alone where one holds the year', () => {
    expect(creationRequest({ ...asked, open: { id: 'p1' } })).toEqual({ reportingPeriodId: 'p1', scope: 'basic' });
  });

  it.each(['start', 'end'] as const)('asks for nothing without its %s', (field) => {
    expect(creationRequest({ ...asked, period: { ...period, [field]: '' } })).toBeNull();
  });

  it('carries the company’s details beside either, and no member for none', () => {
    const entityDetails = { legalForm: 'srl' };
    expect(creationRequest({ ...asked, entityDetails })).toMatchObject({ periodToOpen: {}, entityDetails });
    expect(creationRequest({ ...asked, open: { id: 'p1' }, entityDetails })).toEqual({
      reportingPeriodId: 'p1',
      scope: 'basic',
      entityDetails,
    });
    expect(creationRequest({ ...asked, open: { id: 'p1' } })).not.toHaveProperty('entityDetails');
  });
});
