import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';

/**
 * The console's addresses, read from its route tree (task 298), for the journeys that must open every one of them. A
 * list written by hand holds what somebody remembered: a screen added later was measured, and returned to, only if they
 * did.
 *
 * **What opens no screen of its own is named with why**, and checked both ways: a name no route has is refused here,
 * and `page-frame.spec.ts` opens each one to see that it still draws nothing.
 */
const CONSOLE = fileURLToPath(new URL('../../../apps/admin/src', import.meta.url));

const LEADS_ON = 'leads on to a view of its screen, which is opened there';
const UNBUILT = 'its screen is not built';

const NO_SCREEN: Readonly<Record<string, string>> = {
  '/content/publish': LEADS_ON,
  '/rules/validation': LEADS_ON,
  '/taxonomy/migrations': LEADS_ON,
  '/taxonomy/runs/$runId':
    'needs a run: `page-frame.spec.ts` makes one, and `taxonomy-console.spec.ts` returns to the page of its own',
  '/billing/collections': UNBUILT,
  '/billing/efactura': UNBUILT,
  '/billing/enterprise': UNBUILT,
  '/billing/invoices': UNBUILT,
  '/billing/plans': UNBUILT,
  '/billing/reconciliation': UNBUILT,
  '/billing/refunds': UNBUILT,
  '/billing/revenue': UNBUILT,
};

/** Every address behind the sign-in, from the tree the router's plugin writes and `routes:check` holds current. */
function realmAddresses(): string[] {
  const tree = readFileSync(join(CONSOLE, 'app/route-tree.gen.ts'), 'utf8');
  const byId = /interface FileRoutesById \{([^}]*)\}/u.exec(tree)?.[1] ?? '';
  const addresses = [...byId.matchAll(/'\/_realm(\/[^']+?)\/?':/gu)].map(([, address]) => address);
  const stale = Object.keys(NO_SCREEN).filter((address) => !addresses.includes(address));
  if (addresses.length === 0) throw new Error('console-addresses.ts reads no route from route-tree.gen.ts');
  if (stale.length > 0) throw new Error(`console-addresses.ts names ${stale.join(', ')}, which no route is`);
  return addresses;
}

/** Each screen's own address: its first view, where it has several. */
export const screenAddresses = (): string[] => realmAddresses().filter((address) => !(address in NO_SCREEN));

/** The addresses said to open no screen of their own, but for the one that needs a run to name. */
export const addressesOfNoScreen = (): string[] => Object.keys(NO_SCREEN).filter((address) => !address.includes('$'));

/** The open screen's other views, each at the address its tab leads to; none where the screen has no tabs. */
export const otherViewsOf = (page: Page): Promise<string[]> =>
  page
    .locator('main')
    .locator('nav[aria-label="Părțile paginii"] a:not([aria-current])')
    .evaluateAll((tabs) => tabs.map((tab) => tab.getAttribute('href') ?? ''));

/** How many screens draw a row of tabs, counted in the sources: what a walk that found fewer has missed. */
export const screensOfSeveralViews = (): number =>
  readdirSync(join(CONSOLE, 'features'), { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.tsx') && !path.endsWith('.spec.tsx'))
    .filter((path) => readFileSync(join(CONSOLE, 'features', path), 'utf8').includes('<ScreenTabs')).length;
