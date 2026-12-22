import { RELATIONSHIP_STATE, type AdvisorRosterEntry, type RelationshipState } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ROSTER_CONTROL, rosterRows } from './roster';

const entry = (id: string, state: RelationshipState, client = id): AdvisorRosterEntry => ({
  id,
  firmOrganizationId: 'firm',
  clientOrganizationId: `org-${client}`,
  clientName: client,
  state,
  entityScope: [],
  expiresOn: null,
  declineReason: null,
  requestedAt: 0,
  stateChangedAt: 0,
  entities: null,
  entityCount: 0,
  plan: null,
});

const controls = (entries: readonly AdvisorRosterEntry[]) => rosterRows(entries).map((row) => row.control);

/** S-40's read model: what each row offers. The view's specs are `lib/relationship-roster.spec.ts`'s. */
describe('rosterRows (S-40; FR-192, FR-194 beh. 4)', () => {
  it('lets a granted client be entered and a waiting request be withdrawn', () => {
    expect(controls([entry('a', RELATIONSHIP_STATE.ACTIVE), entry('b', RELATIONSHIP_STATE.PENDING)])).toEqual([
      ROSTER_CONTROL.ENTER,
      ROSTER_CONTROL.WITHDRAW,
    ]);
  });

  it.each([RELATIONSHIP_STATE.REVOKED, RELATIONSHIP_STATE.EXPIRED, RELATIONSHIP_STATE.DECLINED, RELATIONSHIP_STATE.ENDED])(
    'offers a new request on a %s record',
    (state) => {
      expect(controls([entry('a', state)])).toEqual([ROSTER_CONTROL.ASK_AGAIN]);
    },
  );

  it('leaves a closed record with nothing while the same client has a live entry', () => {
    expect(
      controls([entry('new', RELATIONSHIP_STATE.PENDING, 'moara'), entry('old', RELATIONSHIP_STATE.DECLINED, 'moara')]),
    ).toEqual([ROSTER_CONTROL.WITHDRAW, null]);
  });
});
