import { expect, test, type Page } from '../support/test';
import { cleanupAccounts, cleanupSupportRequests, recordSupportRequest } from '../web/support/db';
import { cleanupOrganizations, seedMember, seedOrganization } from './support/organizations';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { currentTotpCode } from './support/totp';

/**
 * Nothing in the console scrolls sideways at 1024 px (task 294; `design_spec.md` §5.2's *one page frame*).
 *
 * **Every address, at the width where the navigation is drawn beside the page and leaves it least**: the page itself,
 * and each box in it that may scroll — a table in its card, a row of tabs — asked whether what it holds is wider than it
 * is. A column added to a table that has no room for it is seen here and nowhere else: the table goes on working, with
 * its last column and the row's controls past the edge.
 *
 * **The rows are as wide as real ones**: a company with a long name and its IDNO, a member's address, an operator whose
 * name is two names. An empty table fits at any width.
 */
const RUN_PREFIX = `e2e-frame-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const OPERATOR = `${RUN_PREFIX}-victoria.lungu-olaru@easyesg.example`;

const ADDRESSES = [
  '/organizations',
  '/metrics',
  '/metrics?view=rules',
  '/support-access',
  '/support-access?view=log',
  '/support-requests',
  '/support-requests?view=data',
  '/content',
  '/content?view=fallback',
  '/content?view=locales',
  '/help-searches',
  '/notification-templates',
  '/platform-status',
  '/taxonomy',
  '/taxonomy?view=mapping',
  '/taxonomy?view=runs',
  '/rules',
  '/rules?view=thresholds',
  '/rules?view=validation',
  '/accounts',
  '/accounts?view=log',
  '/identity-providers',
  '/legal-controller',
  '/credentials',
] as const;

test.afterAll(async () => {
  await cleanupSupportRequests(RUN_PREFIX);
  await cleanupOrganizations();
  await cleanupAccounts(RUN_PREFIX);
  await cleanupOperators(RUN_PREFIX);
});

/** Each box wider inside than out that would scroll sideways, by its label or its class, with how far it runs over. */
const sidewaysScrollers = (page: Page) =>
  page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('main, main *')]
      .filter((element) => element.scrollWidth > element.clientWidth + 1)
      .filter(
        (element) =>
          element === document.documentElement || ['auto', 'scroll'].includes(getComputedStyle(element).overflowX),
      )
      .map(
        (element) =>
          `${element.getAttribute('aria-label') ?? (element.className || element.tagName)} +${element.scrollWidth - element.clientWidth}px`,
      ),
  );

test('no console screen scrolls sideways at 1024 px', async ({ page }) => {
  test.setTimeout(120_000);
  const organizationId = await seedOrganization({
    name: `Casa Vinului Purcari-Olănești SRL ${RUN_PREFIX}`,
    idno: '1003600098765',
  });
  await seedMember({
    organizationId,
    email: `${RUN_PREFIX}-maria.popescu@casa-vinului.example`,
    givenName: 'Maria',
    familyName: 'Popescu',
    phone: null,
    role: 'organization_administrator',
  });
  await recordSupportRequest({ senderEmail: `${RUN_PREFIX}-maria.popescu@casa-vinului.example` });
  provisionOperator({
    email: OPERATOR,
    password: PASSWORD,
    totpSecret: TOTP_SECRET,
    role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR,
  });

  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(OPERATOR);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuați' }).click();
  await page.getByLabel('Cod de verificare').fill(currentTotpCode(TOTP_SECRET));
  await page.getByRole('button', { name: 'Continuați în consolă' }).click();
  await page.waitForURL('**/organizations');

  for (const address of ADDRESSES) {
    await test.step(address, async () => {
      await page.goto(address);
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
      expect(await sidewaysScrollers(page), `${address} scrolls sideways at 1024 px`).toEqual([]);
    });
  }
});
