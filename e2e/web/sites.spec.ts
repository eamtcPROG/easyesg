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
import { confirmFromAnotherDevice } from './support/session';
import { untilHydrated } from './support/hydration';

/**
 * B1's sites in a real browser (tasks 292, 315; UC-19, UC-31, `design_spec.md` S-07 as amended 30 Dec 2026): one found by
 * its address, one placed on the map with no dragging and put back, one placed on the larger map, one placed on a phone,
 * and one answered by hand while neither can be reached.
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
  await confirmFromAnotherDevice(page, await verificationTokenFor(email));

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

/** The card's map, or the larger one's in its dialogue. */
const map = (within: Locator) => within.getByRole('group', { name: 'Harta amplasamentului 1' });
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

  // Said once and taken back once, the reader left on the pin.
  await expect(site.getByText('Marcajul s-a mutat. Adresa a rămas cum era.')).toBeVisible();
  await site.getByRole('button', { name: 'Anulați' }).click();
  await expect(coordinates).toHaveValue(pressed);
  await expect(pin).toBeFocused();
});

test('comes nearer at two presses together and leaves the pin where it was', async ({ page }) => {
  const { site } = await openedOnSite(page, 'nearer');
  await untilDrawn(site);
  const coordinates = site.getByRole('textbox', { name: FIELD.COORDINATES });
  await map(site).locator('canvas').click({ position: { x: 300, y: 180 } });
  await expect(coordinates).toHaveValue(/^4\d\.\d+, 2\d\.\d+$/u);
  const placed = await coordinates.inputValue();

  // The wheel is the page's while the map is among its fields, and the map says how it is the map's.
  const before = await map(site).boundingBox();
  await map(site).locator('canvas').hover({ position: { x: 380, y: 240 } });
  await page.mouse.wheel(0, 60);
  // The library keeps its word in the page and shows it by its opacity, which *visible* does not read.
  const hint = map(site).locator('.maplibregl-cooperative-gesture-screen');
  await expect(hint).toHaveCSS('opacity', '1');
  await expect(hint).toContainText(/Țineți apăsată tasta (Ctrl|⌘) și derulați/u);
  await expect.poll(async () => (await map(site).boundingBox())?.y).not.toBe(before?.y);

  const nearer = map(site).getByRole('button', { name: 'Măriți harta' });
  await expect(nearer).toHaveAttribute('aria-disabled', 'false');
  // From the town, where it opened, to the nearest it goes: five times two presses, and one place throughout.
  for (let twice = 0; twice < 6; twice += 1) {
    await map(site).locator('canvas').dblclick({ position: { x: 380, y: 240 } });
    await page.waitForTimeout(450);
  }
  await expect(nearer).toHaveAttribute('aria-disabled', 'true');
  await expect(coordinates).toHaveValue(placed);
});

test('places a site on the larger map, which its card then shows', async ({ page }) => {
  const { site } = await openedOnSite(page, 'larger');
  await untilDrawn(site);
  const coordinates = site.getByRole('textbox', { name: FIELD.COORDINATES });
  const enlarge = map(site).getByRole('button', { name: 'Hartă mai mare' });
  await enlarge.click();

  const larger = page.getByRole('dialog', { name: 'Amplasament 1' });
  await expect(larger).toHaveAccessibleDescription('Bălți');
  await untilDrawn(larger);
  await settleAnimations(page);
  const frame = await map(larger).boundingBox();
  await map(larger)
    .locator('canvas')
    .click({ position: { x: (frame?.width ?? 0) / 2 - 60, y: (frame?.height ?? 0) / 2 } });
  await expect(larger.getByText(/^4\d\.\d+, 2\d\.\d+$/u)).toBeVisible();
  await expect(map(larger).getByRole('button', { name: 'Înapoi la marcaj' })).toBeVisible();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await settleAnimations(page);
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  }

  await larger.getByRole('button', { name: 'Gata' }).click();
  await expect(larger).toHaveCount(0);
  await expect(coordinates).toHaveValue(/^4\d\.\d+, 2\d\.\d+$/u);
  await expect(enlarge).toBeFocused();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('shows where the site is, and moves its pin on a map of the whole screen', async ({ page }) => {
    const { site } = await openedOnSite(page, 'phone');
    await untilDrawn(site);
    // One control on the card's map, and its picture is that control too: a press on it, wherever it lands.
    await expect(map(site).getByRole('button')).toHaveCount(0);
    await map(site).scrollIntoViewIfNeeded();
    const picture = await map(site).boundingBox();
    await page.touchscreen.tap((picture?.x ?? 0) + 60, (picture?.y ?? 0) + 60);

    const larger = page.getByRole('dialog', { name: 'Amplasament 1' });
    await untilDrawn(larger);
    await settleAnimations(page);
    expect(await larger.boundingBox()).toMatchObject({ x: 0, y: 0, width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await map(larger).locator('canvas').tap({ position: { x: 150, y: 260 } });
    await expect(larger.getByText(/^4\d\.\d+, 2\d\.\d+$/u)).toBeVisible();
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
    await larger.getByRole('button', { name: 'Gata' }).tap();

    await expect(site.getByRole('button', { name: 'Mutați marcajul' })).toBeVisible();
    await expect(site.getByRole('textbox', { name: FIELD.COORDINATES })).toHaveValue(/^4\d\.\d+, 2\d\.\d+$/u);
  });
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
