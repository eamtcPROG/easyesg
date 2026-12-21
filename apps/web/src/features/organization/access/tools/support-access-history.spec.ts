import type { OrganizationSupportAccessEntry } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { STATUS_MEANING } from '@easyesg/ui';
import { openedBy, supportAccessMeaningOf, supportAccessSpan } from './support-access-history';

describe('S-16’s support access (task 238)', () => {
  it('marks a running grant positive, a waiting request pending, and every other state settled', () => {
    expect(supportAccessMeaningOf('active')).toBe(STATUS_MEANING.DONE);
    expect(supportAccessMeaningOf('awaiting')).toBe(STATUS_MEANING.WAITING);
    for (const state of ['declined', 'lapsed', 'ended', 'expired'] as const) {
      expect(supportAccessMeaningOf(state)).toBe(STATUS_MEANING.INACTIVE);
    }
  });

  it('names the section a read opened from its subject, and none for the other reads', () => {
    expect(openedBy({ purpose: 'report_module', subject: '0192f000-0000-7000-8000-0000000000aa/B3' })).toEqual({
      purpose: 'report_module',
      module: 'B3',
    });
    expect(openedBy({ purpose: 'report_modules', subject: '0192f000-0000-7000-8000-0000000000aa' })).toEqual({
      purpose: 'report_modules',
      module: null,
    });
    expect(openedBy({ purpose: 'reports', subject: null })).toEqual({ purpose: 'reports', module: null });
    expect(openedBy({ purpose: 'report_module', subject: 'no-separator' })).toEqual({
      purpose: 'report_module',
      module: null,
    });
  });

  it('spans a grant from when it was given to when it stopped, and has only the asking for one never given', () => {
    const asked = { requestedAt: 1, grantedAt: null, expiresAt: null, ended: null };
    expect(supportAccessSpan(asked)).toEqual({ from: 1, to: null });
    // Running, or run out: until the moment set when it was given.
    expect(supportAccessSpan({ ...asked, grantedAt: 5, expiresAt: 90 })).toEqual({ from: 5, to: 90 });
    // Ended sooner: until it was, whatever moment was set.
    const ended = { occurredAt: 20 } as OrganizationSupportAccessEntry['ended'];
    expect(supportAccessSpan({ ...asked, grantedAt: 5, expiresAt: 90, ended })).toEqual({ from: 5, to: 20 });
  });
});
