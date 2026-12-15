import { describe, expect, it } from 'vitest';
import { STATUS_TONE } from '@easyesg/ui';
import { openedBy, supportAccessToneOf } from './support-access-history';

describe('S-16’s support access (task 238)', () => {
  it('marks a running grant positive, a waiting request pending, and every other state settled', () => {
    expect(supportAccessToneOf('active')).toBe(STATUS_TONE.POSITIVE);
    expect(supportAccessToneOf('awaiting')).toBe(STATUS_TONE.PENDING);
    for (const state of ['declined', 'lapsed', 'ended', 'expired'] as const) {
      expect(supportAccessToneOf(state)).toBe(STATUS_TONE.NEUTRAL);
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
});
