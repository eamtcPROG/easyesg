import { describe, expect, it } from 'vitest';
import { legalDate } from '@/lib/legal-date';
import { monitoringGrantRequest } from './monitoring-access';

describe('monitoringGrantRequest (task 246.2)', () => {
  it('sends no end when no last day is set, and the day in the reporter’s zone when one is', () => {
    expect(monitoringGrantRequest({ lastDay: '' })).toEqual({ expiresOn: null });
    expect(monitoringGrantRequest({ lastDay: '2027-03-31' })).toEqual({ expiresOn: legalDate('2027-03-31') });
  });
});
