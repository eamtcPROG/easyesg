import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '../support/test';
import { settleAnimations } from './support/animations';
import { cleanupAccounts, cleanupOrganizations, grantMembership, seedReport, verificationTokenFor } from './support/db';
import { untilHydrated } from './support/hydration';
import { confirmFromAnotherDevice } from './support/session';
import { siteMap, untilDrawn } from './support/site-map';

/**
 * The company's addresses and sites found and placed on its own page (task 316; UC-52, UC-53, FR-17, `design_spec.md` S-13
 * as amended 30 Dec 2026): what a chosen address and a moved pin fill, that nothing is stored before the save and a discard
 * takes it back, that a site may be in Romania here and in the report alike, and the same on a phone.
 *
 * The parts are the report's, whose journeys (`sites.spec.ts`) hold what a map does; these hold what this page does with
 * them, in the form that saves by a press.
 */
const RUN_PREFIX = `e2e-web-company-sites-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const FIND = 'Găsiți adresa';
const PAIR = /^4\d\.\d+, 2\d\.\d+$/u;
const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

interface Opened {
  readonly reportId: string;
  /** The page's own address, to come back to. */
  readonly record: string;
  readonly site: Locator;
  readonly registered: Locator;
}

/** Signs a new administrator in and opens the record of their company, which has one site in Bălți. */
async function openedOnCompany(page: Page, label: string): Promise<Opened> {
  const email = `${RUN_PREFIX}-${label}@example.md`;
  await page.goto('/register');
  await page.getByLabel('Prenume').fill('Ana');
  await page.getByLabel('Nume de familie').fill('Popescu');
  await page.getByLabel('E-mail de serviciu').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox', { name: /Am citit și accept/ }).check();
  await page.getByRole('button', { name: 'Creați contul' }).click();
  await page.waitForURL('**/verify');
  await confirmFromAnotherDevice(page, await verificationTokenFor(email));

  const organizationId = await grantMembership({ email, organizationName: `${RUN_PREFIX}-${label}` });
  organizations.push(organizationId);
  const name = `${RUN_PREFIX}-${label} SRL`;
  const reportId = await seedReport({ organizationId, name, sites: [{ name: 'Hala', locality: 'Bălți' }] });

  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/home');
  await page.goto('/entities');
  await page.getByRole('link', { name: `Deschideți entitatea ${name}`, exact: true }).click();
  await page.waitForURL(/\/entities\/[0-9a-f-]{36}$/u);
  // Added here rather than seeded: a report's sites are seeded as the company stood that day, not on the company.
  const add = page.getByRole('button', { name: 'Adăugați un amplasament' });
  await untilHydrated(add);
  await add.click();
  await page.getByLabel('Denumirea amplasamentului').fill('Hala');
  const site = page.getByRole('group', { name: 'Hala' });
  await site.getByLabel('Localitatea').fill('Bălți');
  await page.getByRole('button', { name: 'Salvați modificările' }).click();
  await expect(page.getByText('Entitatea a fost salvată')).toBeVisible();
  await page.reload();
  await untilHydrated(site.getByLabel('Denumirea amplasamentului'));
  return { reportId, record: page.url(), site, registered: page.getByRole('region', { name: 'Adresa juridică' }) };
}

/** Types an address and takes the first match with the keyboard. */
async function find(page: Page, box: Locator, words: string): Promise<void> {
  await box.pressSequentially(words, { delay: 20 });
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
}

test('finds the company’s address and its site’s, places the site, and stores it all at the save', async ({ page }) => {
  const { site, registered } = await openedOnCompany(page, 'found');

  await find(page, registered.getByRole('combobox', { name: FIND }), 'independentei 12, balti');
  await expect(registered.getByLabel('Strada și numărul')).toHaveValue(/Independenței 12/u);
  await expect(registered.getByLabel('Localitatea')).toHaveValue('Bălți');

  await untilDrawn(site);
  await find(page, site.getByRole('combobox', { name: FIND }), 'independentei 12, balti');
  await expect(site.getByLabel('Adresa', { exact: true })).toHaveValue(/Independenței 12/u);
  const coordinates = site.getByLabel('Coordonatele');
  await expect(coordinates).toHaveValue(PAIR);
  const found = await coordinates.inputValue();
  await expect(siteMap(site).getByRole('button', { name: /47\.\d+, 27\.\d+/u })).toBeVisible();

  // The map stands beside what is typed, level with the site's name.
  const [name, frame] = [await site.getByLabel('Denumirea amplasamentului').boundingBox(), await siteMap(site).boundingBox()];
  expect(frame?.x ?? 0).toBeGreaterThan((name?.x ?? 0) + (name?.width ?? 0));

  // A press puts the pin on the building, and undo puts it back.
  await siteMap(site)
    .locator('canvas')
    .click({ position: { x: (frame?.width ?? 0) / 2 - 60, y: 90 } });
  await expect(site.getByText('Marcajul s-a mutat. Adresa a rămas cum era.')).toBeVisible();
  await expect(coordinates).not.toHaveValue(found);
  await site.getByRole('button', { name: 'Anulați' }).click();
  await expect(coordinates).toHaveValue(found);

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await settleAnimations(page);
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  }

  await page.getByRole('button', { name: 'Salvați modificările' }).click();
  await expect(page.getByText('Entitatea a fost salvată')).toBeVisible();
  await page.reload();
  await expect(registered.getByLabel('Strada și numărul')).toHaveValue(/Independenței 12/u);
  await expect(coordinates).toHaveValue(found);
  await expect(site.getByRole('combobox', { name: 'Țara' })).toHaveText(/Republica Moldova/u);
});

test('a discard takes back what the search and the pin filled, and empties both boxes', async ({ page }) => {
  const { site, registered } = await openedOnCompany(page, 'discard');
  await untilDrawn(site);
  await find(page, registered.getByRole('combobox', { name: FIND }), 'independentei 12, balti');
  await find(page, site.getByRole('combobox', { name: FIND }), 'independentei 12, balti');
  await expect(page.getByText('Aveți modificări nesalvate.')).toBeVisible();

  await page.getByRole('button', { name: 'Renunțați' }).click();

  await expect(registered.getByLabel('Strada și numărul')).toHaveValue('');
  await expect(registered.getByRole('combobox', { name: FIND })).toHaveValue('');
  await expect(site.getByLabel('Localitatea')).toHaveValue('Bălți');
  await expect(site.getByLabel('Adresa', { exact: true })).toHaveValue('');
  await expect(site.getByLabel('Coordonatele')).toHaveValue('');
  await expect(site.getByRole('combobox', { name: FIND })).toHaveValue('');
});

test('a site may be in Romania, on the company’s page and in its report', async ({ page }) => {
  const { reportId, site } = await openedOnCompany(page, 'romania');
  const country = site.getByRole('combobox', { name: 'Țara' });
  await country.click();
  await page.getByRole('option', { name: 'România' }).click();
  await expect(site.getByText('Harta acoperă doar Republica Moldova.', { exact: false })).toBeVisible();
  await site.getByLabel('Localitatea').fill('Iași');
  await page.getByRole('button', { name: 'Salvați modificările' }).click();
  await expect(page.getByText('Entitatea a fost salvată')).toBeVisible();

  // The report's own list has it, drawn as a list still and not as two cards.
  await page.goto(`/reports/${reportId}/B1`);
  const inReport = page.getByRole('group', { name: 'Amplasament 1' }).getByRole('combobox', { name: /^Țara/u });
  await untilHydrated(inReport);
  await inReport.click();
  await expect(page.getByRole('option')).toHaveText([/^Republica Moldova/u, /^România/u]);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('finds and places a site, the map between its search and its fields', async ({ page }) => {
    const { site } = await openedOnCompany(page, 'phone');
    await expect(site.getByText('Alegeți-o din listă', { exact: false })).toBeVisible();
    await untilDrawn(site);
    const box = async (part: Locator) => (await part.boundingBox())?.y ?? 0;
    expect(await box(site.getByRole('combobox', { name: FIND }))).toBeLessThan(await box(siteMap(site)));
    expect(await box(siteMap(site))).toBeLessThan(await box(site.getByLabel('Adresa', { exact: true })));

    await site.getByRole('button', { name: 'Puneți marcajul pe hartă' }).tap();
    const larger = page.getByRole('dialog', { name: 'Hala' });
    await untilDrawn(larger);
    await settleAnimations(page);
    expect(await larger.boundingBox()).toMatchObject({ x: 0, y: 0, width: 390, height: 844 });
    await siteMap(larger).locator('canvas').tap({ position: { x: 150, y: 260 } });
    await expect(larger.getByText(PAIR)).toBeVisible();
    await larger.getByRole('button', { name: 'Gata' }).tap();

    await expect(site.getByLabel('Coordonatele')).toHaveValue(PAIR);
    await expect(page.getByText('Aveți modificări nesalvate.')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  });
});
