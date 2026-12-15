import { computeEntitlements } from './testing/route-permissions';
import { ROUTE_SEAMS } from './testing/entitlement-seams';

/**
 * **The routes that consume an entitlement are exactly the enumerated ones** (task 54.2; FR-100 behaviour 3). Hermetic,
 * like `route-permissions.spec.ts`: the surface is read from decorator metadata with no provider built.
 */
describe('every entitlement seam is enumerated (task 54.2, FR-100)', () => {
  const declared = Object.fromEntries(
    Object.entries(computeEntitlements()).filter(([, required]) => required !== null),
  );

  it('declares a key on exactly the routes ROUTE_SEAMS lists, and the key it lists', () => {
    expect(declared).toEqual(ROUTE_SEAMS);
  });

  /** 182/67: inline comparatives are free on every plan, so the prior period's read is not a seam (FR-100 AC-3). */
  it('leaves the prior-period read ungated', () => {
    expect(declared).not.toHaveProperty(['GET /reports/:id/prior-period']);
  });
});
