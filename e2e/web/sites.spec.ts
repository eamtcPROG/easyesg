import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '../support/test';
import { settleAnimations } from './support/animations';
import {
  cleanupAccounts,
  cleanupOrganizations,
  disclosureValueOf,
  grantMembership,
  seedReport,
  verificationTokenFor,
} from './support/db';
import { untilHydrated } from './support/hydration';

/**
 * B1's sites in a real browser (task 292; UC-19, UC-31, `design_spec.md` S-07 as amended 22 Dec 2026): one found by its
 * address, one placed on the map with no dragging, and one answered by hand while neither can be reached.
 *
 * **What only this level can show is that the map is a map**: that the library's worker starts from the address the
 * build gave it, that the api's tiles travel through the pass-through and decode, and that a press on the canvas is a
 * place. A unit spec stands a fake in for all three. The search and the map are the test stack's own, holding the centre
 * of Bălți (`infra/compose/geo/fixture/`).
 */
const RUN_PREFIX = `e2e-web-sites-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const FIELD = {
  ADDRESS: 'Adresa amplasamentului',
  CITY: 'Localitatea amplasamentului',
  COORDINATES: 'Coordonatele GPS ale amplasamentului',
} as const;
const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

interface Opened {
  readonly organizationId: string;
  readonly reportId: string;
  readonly site: Locator;
}

/** Signs a new editor in on a report whose company has one site in Bălți, and opens its B1. */
async function openedOnSite(page: Page, label: string): Promise<Opened> {
  const email = `${RUN_PREFIX}-${label}@example.md`;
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

  const organizationId = await grantMembership({ email, organizationName: `${RUN_PREFIX}-${label}` });
  organizations.push(organizationId);
  const reportId = await seedReport({
    organizationId,
    name: `${RUN_PREFIX}-${label} SRL`,
    sites: [{ name: 'Hala', locality: 'Bălți' }],
  });

  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/home');
  await page.goto(`/reports/${reportId}/B1`);
  const site = page.getByRole('group', { name: 'Amplasament 1' });
  await untilHydrated(site.getByRole('textbox', { name: FIELD.ADDRESS }));
  return { organizationId, reportId, site };
}

const map = (site: Locator) => site.getByRole('group', { name: 'Harta amplasamentului 1' });
/** Drawn once its canvas is there and nothing says it is still on its way. */
async function untilDrawn(site: Locator): Promise<void> {
  await map(site).scrollIntoViewIfNeeded();
  await expect(map(site).locator('canvas')).toBeVisible();
  await expect(map(site).getByText('Se încarcă harta')).toHaveCount(0);
}

test('finds a site by its address, which fills its fields and drops the pin', async ({ page }) => {
  const { organizationId, reportId, site } = await openedOnSite(page, 'address');
  await untilDrawn(site);

  const search = site.getByRole('combobox', { name: 'Găsiți adresa amplasamentului' });
  await search.pressSequentially('independentei 12, balti', { delay: 20 });
  // Taken with the keyboard, the first match being the one meant.
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(site.getByRole('textbox', { name: FIELD.ADDRESS })).toHaveValue(/Independenței 12/u);
  await expect(site.getByRole('textbox', { name: FIELD.CITY })).toHaveValue('Bălți');
  await expect(site.getByRole('textbox', { name: FIELD.COORDINATES })).toHaveValue(/^47\.\d+, 27\.\d+$/u);
  await expect(map(site).getByRole('button', { name: /47\.\d+, 27\.\d+/u })).toBeVisible();
  const stored = async (elementKey: string) =>
    (await disclosureValueOf({ organizationId, reportId, elementKey }))?.valueText;
  await expect.poll(() => stored('AddressOfSite'), { timeout: 15_000 }).toMatch(/Independenței 12/u);

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await settleAnimations(page);
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  }
});

test('places a site on the map with no dragging: a press, then the arrow keys', async ({ page }) => {
  const { site } = await openedOnSite(page, 'pin');
  await untilDrawn(site);
  const coordinates = site.getByRole('textbox', { name: FIELD.COORDINATES });
  await expect(coordinates).toHaveValue('');

  // Beside the middle: the file's own country is what may be pressed, and the test stack's is a town's centre.
  const frame = await map(site).boundingBox();
  await map(site)
    .locator('canvas')
    .click({ position: { x: (frame?.width ?? 0) / 2 - 40, y: 80 } });
  await expect(coordinates).toHaveValue(/^4\d\.\d+, 2\d\.\d+$/u);
  const pressed = await coordinates.inputValue();

  const pin = map(site).getByRole('button', { name: new RegExp(pressed.replaceAll('.', '\\.'), 'u') });
  await pin.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(coordinates).not.toHaveValue(pressed);
  const [latitude, longitude] = (await coordinates.inputValue()).split(', ').map(Number);
  const [fromLatitude, fromLongitude] = pressed.split(', ').map(Number);
  expect(latitude).toBeCloseTo(fromLatitude ?? 0, 4);
  expect(longitude).toBeGreaterThan(fromLongitude ?? 0);
  // The town the record gave is as it was: a pin moves the coordinates alone.
  await expect(site.getByRole('textbox', { name: FIELD.CITY })).toHaveValue('Bălți');
});

test('is answered by hand with neither the search nor the map to be had', async ({ page }) => {
  await page.route(/\/api\/v1\/(addresses\/search|map)$/u, (route) => route.abort('internetdisconnected'));
  const { organizationId, reportId, site } = await openedOnSite(page, 'by-hand');

  await expect(site.getByText('Harta nu poate fi încărcată acum.', { exact: false })).toBeVisible();
  await site.getByRole('combobox', { name: 'Găsiți adresa amplasamentului' }).fill('independentei 12');
  await expect(site.getByText('Adresele nu pot fi căutate acum.', { exact: false })).toBeVisible();
  await site.getByRole('textbox', { name: FIELD.ADDRESS }).fill('Strada Independenței 12');
  await site.getByRole('textbox', { name: FIELD.COORDINATES }).fill('47.7612, 27.9289');
  await page.keyboard.press('Tab');
  await expect
    .poll(async () => (await disclosureValueOf({ organizationId, reportId, elementKey: 'AddressOfSite' }))?.valueText, {
      timeout: 15_000,
    })
    .toBe('Strada Independenței 12');
});
