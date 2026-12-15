import fc from 'fast-check';
import { ENTITLEMENT_DECISION_KIND, type EntitlementDecision } from '@api/contracts/entitlement.port';
import { EntitlementNotGrantedError } from '@api/app/filters/entitlement.errors';
import { AcceptanceBeyondSeatAllowanceError, SeatAllowanceReachedError } from '../errors/seat.errors';
import { acceptanceRefusal, issueRefusal } from './seat-refusal';

/** The seat gates' reading of a decision, as properties over every decision and count (NFR-88; task 54.2). */
const decisions = fc.record(
  {
    kind: fc.constantFrom(...Object.values(ENTITLEMENT_DECISION_KIND)),
    limit: fc.option(fc.nat({ max: 1_000 }), { nil: undefined }),
    used: fc.option(fc.nat({ max: 1_000 }), { nil: undefined }),
    upgradePathKey: fc.option(fc.string(), { nil: undefined }),
  },
  { requiredKeys: ['kind'] },
) as fc.Arbitrary<EntitlementDecision>;
const held = fc.integer({ min: 1, max: 1_000 });

describe('seat refusals (FR-102, task 54.2)', () => {
  it('refuses an issue exactly when the decision denies, counting the seats the refusal leaves', () => {
    fc.assert(
      fc.property(decisions, held, (decision, count) => {
        const refusal = issueRefusal({ decision, held: count });
        if (decision.kind !== ENTITLEMENT_DECISION_KIND.DENY) return expect(refusal).toBeNull();
        if (decision.limit === undefined) return expect(refusal).toBeInstanceOf(EntitlementNotGrantedError);
        expect(refusal).toBeInstanceOf(SeatAllowanceReachedError);
        expect(refusal?.extensions).toMatchObject({ limit: decision.limit, used: count - 1 });
      }),
    );
  });

  it('refuses an acceptance exactly when the decision denies, and tells the invitee no count', () => {
    fc.assert(
      fc.property(decisions, (decision) => {
        const refusal = acceptanceRefusal(decision);
        if (decision.kind !== ENTITLEMENT_DECISION_KIND.DENY) return expect(refusal).toBeNull();
        expect(refusal).toBeInstanceOf(AcceptanceBeyondSeatAllowanceError);
        expect(refusal?.extensions).toEqual({});
      }),
    );
  });

  it('carries the seat block on the wire as task 142 shipped it', () => {
    const refusal = issueRefusal({ decision: { kind: 'deny', limit: 10, used: 11 }, held: 11 });
    expect(refusal).toMatchObject({ status: 409, problemType: 'entitlement-quota-exceeded' });
    expect(refusal?.extensions).toEqual({ limit: 10, used: 10 });
  });
});
