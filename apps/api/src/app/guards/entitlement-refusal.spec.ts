import fc from 'fast-check';
import { ENTITLEMENT_DECISION_KIND, type EntitlementDecision } from '@api/contracts/entitlement.port';
import { EntitlementNotGrantedError, EntitlementQuotaExceededError } from '../filters/entitlement.errors';
import { refusalOf } from './entitlement-refusal';

/**
 * The decision-to-refusal mapping, as properties over every decision the port could answer (NFR-88; §12.5.6's
 * task-212 row (5) and task-54.2 row (4)), with the examples that pin the wire values beside them.
 */
const optional = <T>(arbitrary: fc.Arbitrary<T>) => fc.option(arbitrary, { nil: undefined });

const decisions = fc.record(
  {
    kind: fc.constantFrom(...Object.values(ENTITLEMENT_DECISION_KIND)),
    reasonKey: optional(fc.string()),
    limit: optional(fc.nat()),
    used: optional(fc.nat()),
    upgradePathKey: optional(fc.string()),
  },
  { requiredKeys: ['kind'] },
) as fc.Arbitrary<EntitlementDecision>;

describe('refusalOf (AD-5, FR-102)', () => {
  it('admits every allow and every allow-with-warning, whatever else the decision carries', () => {
    fc.assert(
      fc.property(decisions, (decision) => {
        if (decision.kind === ENTITLEMENT_DECISION_KIND.DENY) return;
        expect(refusalOf(decision)).toBeNull();
      }),
    );
  });

  it('refuses every deny, as a ceiling exactly when the decision carries a limit', () => {
    fc.assert(
      fc.property(decisions, (decision) => {
        if (decision.kind !== ENTITLEMENT_DECISION_KIND.DENY) return;
        const refusal = refusalOf(decision);
        if (decision.limit === undefined) {
          expect(refusal).toBeInstanceOf(EntitlementNotGrantedError);
          expect(refusal?.extensions).not.toHaveProperty('limit');
        } else {
          expect(refusal).toBeInstanceOf(EntitlementQuotaExceededError);
          expect(refusal?.extensions).toMatchObject({ limit: decision.limit, used: decision.used ?? decision.limit });
        }
      }),
    );
  });

  it('carries the upgrade path exactly when the decision names one', () => {
    fc.assert(
      fc.property(decisions, (decision) => {
        const refusal = refusalOf(decision);
        if (refusal === null) return;
        if (decision.upgradePathKey === undefined) expect(refusal.extensions).not.toHaveProperty('upgradePathKey');
        else expect(refusal.extensions.upgradePathKey).toBe(decision.upgradePathKey);
      }),
    );
  });

  it('answers a ceiling reached as 409 entitlement-quota-exceeded', () => {
    const refusal = refusalOf({ kind: 'deny', limit: 3, used: 3 });
    expect(refusal).toMatchObject({ status: 409, problemType: 'entitlement-quota-exceeded' });
    expect(refusal?.extensions).toEqual({ limit: 3, used: 3 });
  });

  it('answers a switch not held as 403 entitlement-not-granted', () => {
    const refusal = refusalOf({ kind: 'deny' });
    expect(refusal).toMatchObject({ status: 403, problemType: 'entitlement-not-granted' });
    expect(refusal?.extensions).toEqual({});
  });
});
