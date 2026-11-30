import type { EntitlementPort } from '@api/contracts/entitlement.port';
import { NullEntitlement } from './null-entitlement';

/**
 * The null implementation grants every key it is asked about, including one no catalogue names —
 * keys are open data (182/68), so "grants everything" must not mean "grants the keys this file knows".
 */
describe('NullEntitlement (AD-5)', () => {
  // Through the port, as every consumer holds it: the class itself reads no query.
  const entitlement: EntitlementPort = new NullEntitlement();
  const organizationId = '0b6f3c1e-5a2d-4c8e-9f17-2d4b8a6e1c30';

  it.each(['org.seats.max', 'report.export.pdf', 'module.comprehensive', 'synthetic.key.never.registered'])(
    'allows %s, with nothing beside the kind',
    async (key) => {
      await expect(entitlement.check({ organizationId, key })).resolves.toEqual({ kind: 'allow' });
    },
  );

  it('allows a metered request of any size', async () => {
    await expect(
      entitlement.check({ organizationId, key: 'org.entities.max', requested: Number.MAX_SAFE_INTEGER }),
    ).resolves.toEqual({ kind: 'allow' });
  });
});
