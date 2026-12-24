import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
import { cleanupAccounts, cleanupOrganizations, grantMembership, verificationTokenFor } from './support/db';

/**
 * S-29, the marketing home (tasks 74.3, 305 and 306; FR-204, UC-177), in a real browser — the prerendered page the bundle
 * serves.
 *
 * **What the page must say is FR-204's acceptance, read from the page**: what the platform produces with no sign-in
 * wall (AC-1), the ways on — register, sign in, the help centre, the legal set (AC-2) — no price (AC-10), the same
 * page for a member (AC-9), in each locale at each of UX-73's frames with the WCAG scan clean (AC-6). Its +40% half is
 * `marketing-home.expansion.spec.ts`, which needs the padded server; its caching half is `static-rendering.spec.ts`; its
 * two phone carousels are `marketing-carousels.spec.ts`'s.
 */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const RUN_PREFIX = `e2e-web-marketing-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';
const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

/** Each locale's words as the reader meets them — wire values, so a catalogue edit breaks here on purpose. */
const HOMES = [
  {
    path: '/',
    prefix: '',
    lang: 'ro',
    title: 'easyESG — raportul ESG din facturi',
    heading: 'Raportul ESG din facturi',
    start: 'Începeți raportul',
    topics: 'Unsprezece teme de parcurs',
    firstTopic: 'Date de bază',
    help: 'Mergeți la centrul de ajutor',
    signIn: 'Autentificare',
    banner: 'Antetul site-ului',
  },
  {
    path: '/en',
    prefix: '/en',
    lang: 'en',
    title: 'easyESG — ESG reporting from your bills',
    heading: 'ESG reporting from your bills',
    start: 'Start your report',
    topics: 'Eleven topics to cover',
    firstTopic: 'Basics',
    help: 'Visit the help centre',
    signIn: 'Sign in',
    banner: 'Site header',
  },
  {
    path: '/ru',
    prefix: '/ru',
    lang: 'ru',
    title: 'easyESG — ESG-отчёт из счетов',
    heading: 'ESG-отчёт из счетов',
    start: 'Начать отчёт',
    topics: 'Одиннадцать тем',
    firstTopic: 'Основные данные',
    help: 'Перейти в справочный центр',
    signIn: 'Вход',
    banner: 'Шапка сайта',
  },
] as const;

const FRAMES = [
  { width: 1440, height: 900 },
  { width: 834, height: 1112 },
  { width: 390, height: 844 },
] as const;

for (const home of HOMES) {
  test(`${home.path} says what the platform produces and how to go on, with no sign-in wall`, async ({ page }) => {
    const response = await page.goto(home.path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', home.lang);
    await expect(page).toHaveTitle(home.title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\S/);

    const main = page.getByRole('main');
    await expect(main).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(home.heading);

    // AC-2's ways on: registration where the page opens and where it ends, sign-in on the header and nowhere else.
    const starts = main.getByRole('link', { name: home.start, exact: true });
    await expect(starts).toHaveCount(2);
    for (const start of await starts.all()) await expect(start).toHaveAttribute('href', `${home.prefix}/register`);
    await expect(main.getByRole('link', { name: home.help })).toHaveAttribute('href', `${home.prefix}/help`);
    const banner = page.getByRole('banner', { name: home.banner });
    await expect(banner.getByRole('link', { name: home.signIn, exact: true })).toHaveAttribute(
      'href',
      `${home.prefix}/sign-in`,
    );
    await expect(banner.getByRole('link', { name: home.start, exact: true })).toHaveAttribute(
      'href',
      `${home.prefix}/register`,
    );
    await expect(page.getByRole('contentinfo').getByRole('link')).toHaveCount(3);

    // The eleven Basic sections, in the reader's words.
    const topics = main.getByRole('region', { name: home.topics });
    await expect(topics.getByRole('listitem')).toHaveCount(11);
    await expect(topics.getByText(home.firstTopic, { exact: true })).toBeVisible();
  });
}

test('the opening is one picture, drawn for the width it is read at', async ({ page }) => {
  const opening = page.getByRole('main').getByRole('region', { name: HOMES[0].heading });
  const picture = opening.getByRole('img');
  const trees = opening.locator('picture img');

  await page.setViewportSize({ width: 640, height: 900 });
  await page.goto('/');
  await expect(picture).toHaveCount(1);
  await expect(picture).toHaveAccessibleName(/un teanc de facturi/);
  await expect(trees).toHaveJSProperty('currentSrc', new URL('/marketing/grove-light-small.svg', page.url()).href);

  // One pixel narrower is a phone: one bill in place of the stack, trees of its own, and the way in across the column.
  await page.setViewportSize({ width: 639, height: 900 });
  await expect(picture).toHaveCount(1);
  await expect(picture).toHaveAccessibleName(/unei facturi de energie electrică/);
  await expect(trees).toHaveJSProperty('currentSrc', new URL('/marketing/grove-light-phone.svg', page.url()).href);
  await page.setViewportSize({ width: 390, height: 844 });
  const way = await opening.getByRole('link', { name: HOMES[0].start, exact: true }).boundingBox();
  const title = await opening.getByRole('heading', { level: 1 }).boundingBox();
  expect(way?.width).toBeCloseTo(title?.width ?? 0, 0);
});

test('the header’s sections land below the band that stays in view', async ({ page }) => {
  await page.goto('/');
  const banner = page.getByRole('banner');

  for (const [link, region] of [
    ['Cum funcționează', 'Patru pași'],
    ['Teme', HOMES[0].topics],
  ] as const) {
    await banner.getByRole('link', { name: link, exact: true }).click();
    const heading = page.getByRole('region', { name: region }).getByRole('heading', { level: 2 });
    await expect(heading).toBeInViewport();
    await expect
      .poll(async () => ((await heading.boundingBox())?.y ?? 0) - ((await banner.boundingBox())?.height ?? 0))
      .toBeGreaterThanOrEqual(0);
  }
});

test('on a phone the header keeps sign-in, and its menu holds the rest', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const banner = page.getByRole('banner');
  await expect(banner.getByRole('link', { name: HOMES[0].signIn, exact: true })).toBeVisible();
  await expect(banner.getByRole('link', { name: HOMES[0].start, exact: true })).toBeHidden();

  await banner.getByRole('button', { name: 'Meniu' }).click();
  const menu = page.getByRole('dialog');
  await expect(menu.getByRole('link', { name: 'Centrul de ajutor' })).toHaveAttribute('href', '/help');
  await expect(menu.getByRole('link', { name: 'Creați un cont' })).toHaveAttribute('href', '/register');
});

test('a figure typed into the question is worked out on the report beside it', async ({ page }) => {
  await page.goto('/');
  const trial = page.getByRole('region', { name: 'Încercați o întrebare' });
  const figures = trial.getByRole('definition');

  await trial.getByRole('textbox', { name: 'Câtă energie electrică ați consumat?' }).fill('100000');
  await expect(figures.nth(0)).toHaveText('100 MWh');
  // 0.59464 t to the MWh, the seeded factor `sample-report.spec.ts` holds the page to.
  await expect(figures.nth(1)).toHaveText('59,5 t CO2e');

  await trial.getByRole('button', { name: 'Nu știu' }).click();
  await expect(figures.nth(3)).toHaveText('Indisponibil');
});

test('the page speaks of ESG reporting and never of VSME (project owner, task 305)', async ({ page }) => {
  for (const home of HOMES) {
    await page.goto(home.path);
    const text = await page.locator('body').innerText();
    expect(text, home.path).toContain('ESG');
    expect(text, home.path).not.toContain('VSME');
  }
});

test('the home stays light on a device that prefers dark (task 305)', async ({ page }) => {
  const ground = () => page.locator('#start').evaluate((node) => getComputedStyle(node).backgroundImage);
  const text = () => page.getByRole('heading', { level: 1 }).evaluate((node) => getComputedStyle(node).color);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const light = [await ground(), await text()];

  await page.emulateMedia({ colorScheme: 'dark' });
  expect([await ground(), await text()]).toEqual(light);
});

test('no price and no plan is written into the page (task 74.6)', async ({ page }) => {
  for (const home of HOMES) {
    await page.goto(home.path);
    const text = await page.getByRole('main').innerText();
    expect(text, home.path).not.toMatch(/\b(MDL|EUR|USD)\b|€|\$/);
  }
});

test('a signed-in member is served the same page, with no redirect (182/120)', async ({ page }) => {
  await signedIn(page, 'member');

  const response = await page.goto('/');

  expect(response?.status()).toBe(200);
  expect(response?.request().redirectedFrom()).toBeNull();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(HOMES[0].heading);
});

for (const frame of FRAMES) {
  for (const home of HOMES) {
    test(`axe finds no violations on ${home.path} at ${frame.width}`, async ({ page }) => {
      // Every picture arrived, wherever the page is scrolled to: less motion draws the page finished.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize(frame);
      await page.goto(home.path);
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(results.violations).toEqual([]);
    });
  }
}

async function signedIn(page: Page, label: string): Promise<void> {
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

  organizations.push(await grantMembership({ email, organizationName: `${RUN_PREFIX}-${label}` }));

  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/home');
}
