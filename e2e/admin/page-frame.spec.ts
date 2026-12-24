import { expect, test, type Page } from '../support/test';
import { cleanupAccounts, cleanupSupportRequests, recordSupportRequest } from '../web/support/db';
import { addressesOfNoScreen, otherViewsOf, screenAddresses, screensOfSeveralViews } from './support/console-addresses';
import { cleanupFilledLists, fillLists } from './support/filled-lists';
import { cleanupOrganizations, seedMember, seedOrganization } from './support/organizations';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { currentTotpCode } from './support/totp';

/**
 * Nothing in the console scrolls sideways at 1024 px (task 294; `design_spec.md` §5.2's *one page frame*).
 *
 * **Every address the route tree holds, at the width where the navigation is drawn beside the page and leaves it least**
 * (the addresses since task 298, `support/console-addresses.ts`): the page itself, and each box in it that may scroll —
 * a table in its card, a row of tabs — asked whether what it holds is wider than it is. A column added to a table that
 * has no room for it is seen here and nowhere else: the table goes on working, with its last column and the row's
 * controls past the edge.
 *
 * **The rows are as wide as real ones**: a company with a long name and its IDNO, a member's address, an operator whose
 * name is two names. **An empty table fits at any width**, so each view must draw a table with rows before it is
 * measured (task 298), and the ones that draw no table are named with why, checked both ways.
 */
const RUN_PREFIX = `e2e-frame-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const OPERATOR = `${RUN_PREFIX}-victoria.lungu-olaru@easyesg.example`;

/** The views that draw no table, however much the platform holds. */
const NO_TABLE: Readonly<Record<string, string>> = {
  '/content?view=locales': 'each language is a row of a card, with its sign-offs',
  '/credentials': 'the account’s own password, factor and codes',
  '/legal-controller': 'one operator, in a form',
  '/platform-status': 'one status, in a form',
  '/support-access': 'each access in progress is a card',
  '/taxonomy?view=mapping': 'its table is of the labels a pair changes, and the two registered versions change none',
};

let runId: string | null = null;

test.afterAll(async () => {
  await cleanupFilledLists({ mark: RUN_PREFIX, runId });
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

/** How many body rows each table in the page's column drew. */
const tableRows = (page: Page): Promise<number[]> =>
  page
    .getByRole('main')
    .locator('table')
    .evaluateAll((tables) => tables.map((table) => table.querySelectorAll('tbody tr').length));

async function open(page: Page, address: string): Promise<void> {
  await page.goto(address);
  await page.waitForLoadState('networkidle');
}

async function measure(page: Page, address: string): Promise<void> {
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  const rows = await tableRows(page);
  expect(rows.length > 0, `${address} draws a table, or is named in NO_TABLE as drawing none`).toBe(!(address in NO_TABLE));
  expect(rows, `${address} draws an empty table, which fits at any width`).not.toContain(0);
  expect(await sidewaysScrollers(page), `${address} scrolls sideways at 1024 px`).toEqual([]);
}

test.beforeAll(async () => {
  const organizationId = await seedOrganization({
    name: `Casa Vinului Purcari-Olănești SRL ${RUN_PREFIX}`,
    idno: '1003600098765',
  });
  const senderEmail = `${RUN_PREFIX}-maria.popescu@casa-vinului.example`;
  await seedMember({
    organizationId,
    email: senderEmail,
    givenName: 'Maria',
    familyName: 'Popescu',
    phone: null,
    role: 'organization_administrator',
  });
  const ticket = await recordSupportRequest({ senderEmail });
  provisionOperator({
    email: OPERATOR,
    password: PASSWORD,
    totpSecret: TOTP_SECRET,
    role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR,
  });
  ({ runId } = await fillLists({ mark: RUN_PREFIX, organizationId, operatorEmail: OPERATOR, ticket }));
});

test('no console screen scrolls sideways at 1024 px', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(OPERATOR);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuați' }).click();
  await page.getByLabel('Cod de verificare').fill(currentTotpCode(TOTP_SECRET));
  await page.getByRole('button', { name: 'Continuați în consolă' }).click();
  await page.waitForURL('**/organizations');

  let severalViews = 0;
  const measured: string[] = [];
  for (const screen of [...screenAddresses(), `/taxonomy/runs/${runId}`]) {
    await open(page, screen);
    await test.step(screen, () => measure(page, screen));
    const views = await otherViewsOf(page);
    if (views.length > 0) severalViews += 1;
    for (const view of views) {
      await open(page, view);
      await test.step(view, () => measure(page, view));
    }
    measured.push(screen, ...views);
  }
  // A row of tabs the walk did not read would leave its views unmeasured with nothing said.
  expect(severalViews).toBe(screensOfSeveralViews());
  expect(Object.keys(NO_TABLE).filter((address) => !measured.includes(address))).toEqual([]);

  // A draft open puts a field and a removal in each row, which is the widest the factors' table gets (task 295).
  await test.step('/rules, with a draft open', async () => {
    await open(page, '/rules');
    await page.getByRole('button', { name: /^Începeți revizia \d+$/u }).click();
    await expect(page.getByRole('main').getByRole('table').getByRole('textbox')).not.toHaveCount(0);
    await measure(page, '/rules');
    // Nothing was typed, so nothing is asked on the way out.
  });

  for (const address of addressesOfNoScreen()) {
    await test.step(`${address} opens no screen of its own`, async () => {
      await open(page, address);
      const drawn = await page.getByRole('main').getByRole('heading', { level: 1 }).count();
      const drawsAScreen = new URL(page.url()).pathname === address && drawn > 0;
      expect(drawsAScreen, `${address} draws a screen: take it out of NO_SCREEN`).toBe(false);
    });
  }
});
