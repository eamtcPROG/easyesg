import { Test } from '@nestjs/testing';
import { ENTITLEMENT_PORT, type EntitlementPort } from '@api/contracts/entitlement.port';
import { EntitlementModule } from './entitlement.module';
import { NullEntitlement } from './providers/null-entitlement';
import { ORGANIZATION_PLANS, type OrganizationPlans } from '@api/contracts/organization-plans.port';
import { NullOrganizationPlans } from './providers/null-organization-plans';

/**
 * The module binds the null implementation to the port, and exports it (task 54.1; §12.5.6's task-54.1 row). A
 * unit spec rather than only the e2e boot, so the binding fails `pnpm test` — and its coverage floor (task 54.3) —
 * the moment it moves, without a database.
 */
describe('EntitlementModule (AD-5)', () => {
  it('provides ENTITLEMENT_PORT as the null implementation', async () => {
    const testing = await Test.createTestingModule({ imports: [EntitlementModule] }).compile();
    const port = testing.get<EntitlementPort>(ENTITLEMENT_PORT);

    expect(port).toBeInstanceOf(NullEntitlement);
    await expect(port.check({ organizationId: 'org', key: 'org.seats.max' })).resolves.toEqual({ kind: 'allow' });
  });

  it('provides ORGANIZATION_PLANS answering no plan for every organization, until 54.4 (task 69)', async () => {
    const testing = await Test.createTestingModule({ imports: [EntitlementModule] }).compile();
    const plans = testing.get<OrganizationPlans>(ORGANIZATION_PLANS);

    expect(plans).toBeInstanceOf(NullOrganizationPlans);
    await expect(plans.planOf({ organizationIds: ['a', 'b'] })).resolves.toEqual(
      new Map([
        ['a', null],
        ['b', null],
      ]),
    );
  });
});
