import { expect, test, type Page } from '../support/test';
import { cleanupAccounts, cleanupOrganizations, grantMembership, verificationTokenFor } from './support/db';
import {
  publishLocaleRegistration,
  restoreSlot,
  snapshotLocaleRegistration,
  type SlotSnapshot,
} from './support/provider-config';
import { accountTrigger } from './support/session';

/**
 * The interface's language choices read the platform's offer (task 252; FR-63 behaviour 6; `architecture.md` §12.5.6's
 * task-252 row). What only this suite can prove: a registration published to the store reaches the signed-in chrome's
 * language choice and the proxy's routing through the real api and the built bundle — the store's poll, the api's read
 * and the web's five-second hold between them — while the prerendered home keeps its static switcher.
 *
 * **It changes what every other suite is offered**, so it restores the registration it found and waits, before it
 * ends, until the withdrawn locale is served again: the api's poll and the web's hold would otherwise carry the
 * withdrawal into the next suite. Suites run one at a time (`workers: 1`).
 */
const RUN_PREFIX = `e2e-web-locale-offer-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';
const organizations: string[] = [];
/** The api polls the store within five seconds, and the proxy and the pages each hold an answer five more. */
const OFFER_PROPAGATION = { timeout: 25_000, intervals: [500, 1_000] };

let found: SlotSnapshot | null = null;

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

async function registerAndSignIn(page: Page, email: string): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('Prenume').fill('Ana');
  await page.getByLabel('Nume de familie').fill('Popescu');
  await page.getByLabel('E-mail de serviciu').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox', { name: /Am citit și accept/ }).check();
  await page.getByRole('button', { name: 'Creați contul' }).click();
  await page.waitForURL('**/verify');
  await page.goto(`/verify?token=${await verificationTokenFor(email)}`);
  await page.getByRole('button', { name: 'Confirmați adresa' }).click();
  await expect(page.getByText('Adresa este confirmată')).toBeVisible();
  organizations.push(await grantMembership({ email, organizationName: `${RUN_PREFIX} Offer` }));

  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/home');
}

/** Where an address in Russian lands — itself while Russian is offered, the Romanian address once it is not. */
async function landingOf(page: Page, path: string): Promise<string> {
  await page.goto(path);
  return new URL(page.url()).pathname;
}

test('a registration naming two locales is what a signed-in screen offers, and the third’s addresses are Romanian', async ({
  page,
}) => {
  const email = `${RUN_PREFIX}-ana@example.md`;
  await registerAndSignIn(page, email);

  found = await snapshotLocaleRegistration();
  try {
    await publishLocaleRegistration(['ro', 'en']);

    // The proxy: an address in the withdrawn locale is the source locale's, its query kept.
    await expect
      .poll(() => landingOf(page, '/ru/legal/terms'), OFFER_PROPAGATION)
      .toBe('/legal/terms');
    await page.goto('/ru/reports?status=open');
    expect(new URL(page.url())).toMatchObject({ pathname: '/reports', search: '?status=open' });

    // The signed-in chrome: the account corner's language submenu lists the two offered, in the registry's order.
    // Waited for in its own right: the proxy and the pages are separate bundles, each holding the offer five seconds,
    // so the chrome may follow the proxy by up to that long.
    await expect(async () => {
      await page.goto('/home');
      await accountTrigger(page, { email }).click();
      await page.getByRole('menuitem', { name: /Limba interfeței/ }).click();
      const submenu = page.getByRole('menu', { name: /Limba interfeței/ });
      await expect(submenu.getByRole('menuitem')).toHaveText(['Română', 'English'], { timeout: 1_000 });
    }).toPass(OFFER_PROPAGATION);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');

    // S-27: each of the three languages lists the offer.
    await page.goto('/account');
    await page.getByRole('combobox', { name: 'Limba interfeței' }).click();
    await expect(page.getByRole('option')).toHaveText(['Română', 'English']);
    await page.keyboard.press('Escape');

    // The prerendered home keeps every built locale (row (3)): its switcher is drawn at build time.
    await page.goto('/');
    await page.getByRole('button', { name: 'Limba interfeței: Română' }).click();
    await expect(page.getByRole('menuitem')).toHaveText(['Română', 'English', 'Русский']);
    await page.keyboard.press('Escape');
  } finally {
    // Restored, and Russian served again before the next suite starts — on a failure too, or the next suite's Russian
    // addresses would be turned back for up to ten seconds.
    if (found !== null) await restoreSlot(found);
    await expect.poll(() => landingOf(page, '/ru/legal/terms'), OFFER_PROPAGATION).toBe('/ru/legal/terms');
  }
});
