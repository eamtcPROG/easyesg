import { RELATIONSHIP_STATE } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ROSTER_ENDING, rosterRowActions } from './roster';

/** S-40's read model (task 118.1): what each state offers. The view's specs are `lib/relationship-roster.spec.ts`'s. */
describe('rosterRowActions (S-40; FR-194 beh. 4)', () => {
  it('lets an active entry be entered or ended', () => {
    expect(rosterRowActions(RELATIONSHIP_STATE.ACTIVE)).toEqual({ enter: true, ending: ROSTER_ENDING.END });
  });

  it('lets a pending request be withdrawn, and not entered', () => {
    expect(rosterRowActions(RELATIONSHIP_STATE.PENDING)).toEqual({ enter: false, ending: ROSTER_ENDING.WITHDRAW });
  });

  it.each([RELATIONSHIP_STATE.REVOKED, RELATIONSHIP_STATE.EXPIRED, RELATIONSHIP_STATE.DECLINED, RELATIONSHIP_STATE.ENDED])(
    'offers nothing on a %s record',
    (state) => {
      expect(rosterRowActions(state)).toEqual({ enter: false, ending: null });
    },
  );
});
