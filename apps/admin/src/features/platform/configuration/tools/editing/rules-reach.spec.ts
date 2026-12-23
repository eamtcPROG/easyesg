import { API_OUTCOME, type ApiOutcome, type RuleReach, type RuleReachAnswer } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { REACH_STANDING, REACH_WAIT_MS, followedStanding, reachStanding, refusalOf, type ReachStanding } from './rules-reach';

const REACH: RuleReach = { organizations: 3, reports: 4 };
const NONE: RuleReach = { organizations: 0, reports: 0 };
const answer = (reach: RuleReach | null): ApiOutcome<RuleReachAnswer> => ({
  status: API_OUTCOME.Ok,
  value: { id: reach === null ? 'a-count' : null, reach },
  messages: [],
});
const problem = (status: number): ApiOutcome<RuleReachAnswer> => ({
  status: API_OUTCOME.Problem,
  problem: { type: 'about:blank', title: '', status },
});
const UNREACHABLE: ApiOutcome<RuleReachAnswer> = { status: API_OUTCOME.Unreachable };
const COUNTING: ReachStanding = { kind: REACH_STANDING.COUNTING };
const UNKNOWN: ReachStanding = { kind: REACH_STANDING.UNKNOWN };

describe('a count the worker is making', () => {
  it('is waited for until it is in, through an answer lost on the way', () => {
    expect(followedStanding({ followed: undefined, waitedMs: 0 })).toEqual(COUNTING);
    for (const followed of [answer(null), UNREACHABLE, problem(500)]) {
      expect(followedStanding({ followed, waitedMs: REACH_WAIT_MS - 1 })).toEqual(COUNTING);
      expect(followedStanding({ followed, waitedMs: REACH_WAIT_MS })).toEqual(UNKNOWN);
    }
  });

  it('is taken however late it came, and given up at once where the api has no such count', () => {
    expect(followedStanding({ followed: answer(REACH), waitedMs: REACH_WAIT_MS * 2 })).toEqual({ kind: REACH_STANDING.COUNTED, reach: REACH });
    expect(followedStanding({ followed: problem(404), waitedMs: 0 })).toEqual(UNKNOWN);
  });
});

describe('how many a change reaches', () => {
  it('is the api’s own answer where it had one, none included, and the worker’s where it did not', () => {
    expect(reachStanding({ asked: undefined, followed: COUNTING })).toEqual(COUNTING);
    expect(reachStanding({ asked: answer(NONE), followed: COUNTING })).toEqual({ kind: REACH_STANDING.COUNTED, reach: NONE });
    expect(reachStanding({ asked: answer(null), followed: UNKNOWN })).toEqual(UNKNOWN);
  });

  it('is unknown where it could not be asked for, whatever an earlier count came to', () => {
    const earlier: ReachStanding = { kind: REACH_STANDING.COUNTED, reach: REACH };
    expect(reachStanding({ asked: UNREACHABLE, followed: earlier })).toEqual(UNKNOWN);
    expect(reachStanding({ asked: problem(503), followed: earlier })).toEqual(UNKNOWN);
  });
});

describe('what the change itself is refused for', () => {
  it('is what the api refused, and never the api failing', () => {
    expect(refusalOf(problem(409))).toEqual(problem(409));
    expect(refusalOf(problem(400))).toEqual(problem(400));
    expect(refusalOf(problem(500))).toBeNull();
    expect(refusalOf(UNREACHABLE)).toBeNull();
    expect(refusalOf(answer(null))).toBeNull();
  });
});
