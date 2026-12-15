import { REQUEST_OUTCOME, refusalOf } from './request-outcome';

describe('refusalOf', () => {
  it('answers as accepted where the address named nothing', () => {
    expect(refusalOf([])).toBeNull();
  });

  it('answers as accepted where any relationship was created, whatever became of the rest', () => {
    expect(refusalOf([REQUEST_OUTCOME.OPEN, REQUEST_OUTCOME.CREATED, REQUEST_OUTCOME.OVER_QUOTA])).toBeNull();
  });

  it('prefers the open relationship, then the throttle, then the quota', () => {
    expect(refusalOf([REQUEST_OUTCOME.OVER_QUOTA, REQUEST_OUTCOME.THROTTLED, REQUEST_OUTCOME.OPEN])).toBe('open');
    expect(refusalOf([REQUEST_OUTCOME.OVER_QUOTA, REQUEST_OUTCOME.THROTTLED])).toBe('throttled');
    expect(refusalOf([REQUEST_OUTCOME.OVER_QUOTA])).toBe('over_quota');
  });
});
