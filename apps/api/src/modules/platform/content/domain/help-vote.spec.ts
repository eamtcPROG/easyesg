import { shownVotes, voteMonth } from './help-vote';

describe('voteMonth', () => {
  it('answers the first day of the month a day falls in', () => {
    expect(voteMonth({ today: '2026-12-01' })).toBe('2026-12-01');
    expect(voteMonth({ today: '2026-12-31' })).toBe('2026-12-01');
    expect(voteMonth({ today: '2027-02-28' })).toBe('2027-02-01');
  });
});

describe('shownVotes', () => {
  it('shows nothing beneath the bound — neither count, so three votes read as none', () => {
    expect(shownVotes({ count: { yes: 19, no: 0 }, shownFrom: 20 })).toEqual({ yes: null, votes: null });
    expect(shownVotes({ count: { yes: 0, no: 0 }, shownFrom: 20 })).toEqual({ yes: null, votes: null });
  });

  it('shows the counts from the vote that reaches the bound, yes and no together', () => {
    expect(shownVotes({ count: { yes: 12, no: 8 }, shownFrom: 20 })).toEqual({ yes: 12, votes: 20 });
    expect(shownVotes({ count: { yes: 312, no: 29 }, shownFrom: 20 })).toEqual({ yes: 312, votes: 341 });
  });
});
