import { createRouter, type AnyRoute } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { routeTree } from '~/app/route-tree.gen';

/**
 * Every screen behind the realm says what it reads when it opens (task 277.1). Nothing else would notice one that did
 * not: a screen with no `reads` draws correctly and asks for its data after the probe, as every screen did before.
 *
 * **The exceptions are named, and the naming is checked both ways** — an address whose screen is not built yet, and the
 * redirect — so building one of them without its reads fails here.
 */
const READS_NOTHING: readonly string[] = [
  '/_realm/billing/collections',
  '/_realm/billing/efactura',
  '/_realm/billing/enterprise',
  '/_realm/billing/invoices',
  '/_realm/billing/plans',
  '/_realm/billing/reconciliation/',
  '/_realm/billing/refunds',
  '/_realm/billing/revenue',
  '/_realm/content/publish',
  '/_realm/rules/validation',
  '/_realm/taxonomy/migrations',
];

const { routesById } = createRouter({
  routeTree,
  context: { queryClient: new QueryClient(), openScreen: () => undefined },
});
const screens = Object.entries<AnyRoute>({ ...routesById }).filter(([id]) => id.startsWith('/_realm/'));

describe('the reads each console screen opens with', () => {
  it('walks every screen behind the realm', () => {
    expect(screens.length).toBeGreaterThan(READS_NOTHING.length);
  });

  it('is declared by every built screen, and by no other address', () => {
    const undeclared = screens.filter(([, route]) => route.options.staticData?.reads === undefined).map(([id]) => id);

    expect(undeclared.toSorted()).toEqual(READS_NOTHING);
  });

  it.each(screens.filter(([id]) => !READS_NOTHING.includes(id)))('%s opens with at least one', (_id, route) => {
    expect(route.options.staticData?.reads?.({ search: {}, params: { runId: 'r-1' } })).not.toHaveLength(0);
  });
});
