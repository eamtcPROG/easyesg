import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '../support/test';
import {
  cleanupAccounts,
  cleanupOrganizations,
  grantMembership,
  seedReport,
  verificationTokenFor,
} from './support/db';
import { untilHydrated } from './support/hydration';
import { confirmFromAnotherDevice } from './support/session';

/**
 * What a window the drawings do not show is used for (task 309; `design_spec.md` §11.1) — the artboards are 1440, 834
 * and 390, so nothing else in the suite measures a page past the first or between it and the second, and every promise
 * here is a place on the screen, which no unit spec can measure.
 *
 * **Each is asked where the drawings hold as well**, and there nothing may have moved: an arrangement that had simply
 * been turned on everywhere would pass every wide assertion.
 */
const RUN_PREFIX = `e2e-web-wide-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const TABLET = { width: 834, height: 1112 } as const;
const LAPTOP = { width: 1366, height: 768 } as const;
const DRAWN = { width: 1440, height: 900 } as const;
const WIDE = { width: 1880, height: 1000 } as const;
const VAST = { width: 2560, height: 1300 } as const;
/** About the narrowest window with a site's four short answers on one row, so where each has least room for its name. */
const FOUR_ACROSS = { width: 1700, height: 1000 } as const;
/** `--grid-gutter`, between the questions and the check beside them. */
const GUTTER = 24;
/** `--content-max`. */
const CEILING = 1200;
/** `--public-max`, 83rem. */
const PUBLIC_MEASURE = 1328;
const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

interface Edges {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly width: number;
}

const edgesOf = (locator: Locator): Promise<Edges> =>
  locator.evaluate((element) => {
    const { left, right, top, bottom, width } = element.getBoundingClientRect();
    return { left, right, top, bottom, width };
  });

/** Asks until it holds: two places are read one after the other, and what arrives above them between the two moves both. */
const settled = (promise: () => Promise<void>): Promise<void> => expect(promise).toPass({ timeout: 10_000 });

/** Signs a new editor in, with a report whose company has one site. */
async function signedInWithReport(page: Page, label: string): Promise<string> {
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
  return reportId;
}

test('a question is answered beside its words, and the questions run up to the report check', async ({ page }) => {
  const reportId = await signedInWithReport(page, 'report');
  await page.goto(`/reports/${reportId}/B1`);

  const question = page.getByRole('group', { name: 'Cifra de afaceri', exact: true });
  const words = question.getByText('Cifra de afaceri netă', { exact: false });
  const answer = question.getByRole('textbox');
  const check = page.getByRole('complementary').filter({ hasText: 'Verificarea raportului' });
  await untilHydrated(answer);

  await page.setViewportSize(DRAWN);
  await settled(async () => {
    expect((await edgesOf(answer)).top).toBeGreaterThan((await edgesOf(words)).bottom);
  });

  await page.setViewportSize(WIDE);
  await settled(async () => {
    expect((await edgesOf(answer)).left).toBeGreaterThan((await edgesOf(words)).right);
    expect((await edgesOf(answer)).top).toBeLessThan((await edgesOf(words)).top);
    expect((await edgesOf(check)).left - (await edgesOf(question)).right).toBeCloseTo(GUTTER, 0);
  });

  // A laptop keeps the check in a bar at the foot, so the questions run to the page's own edge, and the bar with them.
  const main = page.getByRole('main');
  const bar = main.getByRole('button', { name: 'Raportul nu a fost încă verificat' });
  await page.setViewportSize(LAPTOP);
  const inset = await main.evaluate((element) => parseFloat(getComputedStyle(element).paddingInlineEnd));
  await settled(async () => {
    expect((await edgesOf(answer)).left).toBeGreaterThan((await edgesOf(words)).right);
    expect((await edgesOf(main)).right - (await edgesOf(question)).right).toBeCloseTo(inset, 0);
    expect((await edgesOf(bar)).right).toBeCloseTo((await edgesOf(question)).right, 0);
  });

  await page.setViewportSize(TABLET);
  await settled(async () => {
    expect((await edgesOf(answer)).top).toBeGreaterThan((await edgesOf(words)).bottom);
  });

  // Past the ceiling the questions stop growing and the check stays at their edge.
  await page.setViewportSize(VAST);
  await settled(async () => {
    expect((await edgesOf(question)).width).toBeCloseTo(CEILING, 0);
    expect((await edgesOf(check)).left - (await edgesOf(question)).right).toBeCloseTo(GUTTER, 0);
  });
});

test("a site's four short answers share a row, each name inside its own column", async ({ page }) => {
  const reportId = await signedInWithReport(page, 'site');
  await page.setViewportSize(FOUR_ACROSS);
  await page.goto(`/reports/${reportId}/B1`);

  const site = page.getByRole('group', { name: 'Amplasament 1' });
  const parts = ['Codul poștal al', 'Localitatea', 'Țara', 'Coordonatele GPS ale'].map((name) =>
    site.getByRole('group', { name: `${name} amplasamentului`, exact: true }),
  );
  await expect(parts[3]).toBeVisible();

  await settled(async () => {
    const tops = await Promise.all(parts.map(async (part) => (await edgesOf(part)).top));
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
  });
  for (const part of parts) {
    // Not `scrollWidth`, which a visible overflow leaves alone in a grid's track.
    const spill = await part.evaluate((element) => {
      const edge = element.getBoundingClientRect().right;
      return Math.max(...[...element.querySelectorAll('*')].map((inner) => inner.getBoundingClientRect().right - edge));
    });
    expect(spill).toBeLessThanOrEqual(1);
  }

  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(violations).toEqual([]);
});

test('account security takes the workspace, and its password form keeps a measure', async ({ page }) => {
  await signedInWithReport(page, 'credentials');
  await page.setViewportSize(WIDE);
  await page.goto('/account/credentials');
  const change = page.getByRole('button', { name: 'Schimbați parola' });
  await untilHydrated(change);
  await change.click();

  const main = page.getByRole('main');
  const card = page.getByRole('region', { name: 'Parolă' });
  const inset = await main.evaluate((element) => parseFloat(getComputedStyle(element).paddingInlineEnd));
  await settled(async () => {
    expect((await edgesOf(main)).right - (await edgesOf(card)).right).toBeCloseTo(inset, 0);
    const field = await edgesOf(page.getByLabel('Parola nouă', { exact: true }));
    expect(field.width).toBeLessThan((await edgesOf(card)).width / 2);
  });
});

test("registration's rules stand in two columns, and in one on a phone", async ({ page }) => {
  await page.setViewportSize(DRAWN);
  await page.goto('/register');
  const rule = (words: string) => page.getByRole('listitem').filter({ hasText: words });
  const first = rule('Între 8 și 128 de caractere');
  const second = rule('Cel puțin o literă mică');

  await settled(async () => {
    expect((await edgesOf(second)).top).toBeCloseTo((await edgesOf(first)).top, 0);
    expect((await edgesOf(second)).left).toBeGreaterThan((await edgesOf(first)).right);
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await settled(async () => {
    expect((await edgesOf(second)).top).toBeGreaterThanOrEqual((await edgesOf(first)).bottom);
  });
});

test('a legal page stands in the middle of the window', async ({ page }) => {
  await page.goto('/legal/privacy');
  const heading = page.getByRole('heading', { level: 1 });
  const standing = page.getByText('În vigoare din', { exact: false }).first();

  for (const viewport of [DRAWN, WIDE, VAST]) {
    await page.setViewportSize(viewport);
    await settled(async () => {
      const { left } = await edgesOf(heading);
      const { right } = await edgesOf(standing);
      expect(Math.abs(left - (viewport.width - right))).toBeLessThanOrEqual(1);
      // Equal margins alone would hold for a page that filled the window from edge to edge.
      expect(right - left).toBeCloseTo(PUBLIC_MEASURE, 0);
    });
  }
});
