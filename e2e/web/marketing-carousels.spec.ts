import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { COOKIE_POLICY_VERSION_IN_FORCE } from '../../packages/i18n/src/cookie-choice';
import { expect, test } from '../support/test';

/**
 * The marketing home's two carousels on a phone (task 305; `design_spec.md` S-29): the steps play by themselves for one
 * lap and the topics never do — the project owner's rule — and either one is the reader's from their first touch.
 *
 * **Read from the dots and from the slide itself**: the current dot is what assistive technology is told, and says nothing
 * of whether the track went there. The moves are timed by an animation, so each wait is for the state and none is a
 * sleep, but the one that asserts nothing moved.
 */
const PHONE = { width: 390, height: 844 };
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** Longer than a slide stays, 3.6 s. */
const PAST_A_SLIDE = 5_000;

const band = (page: Page, name: string): Locator => page.getByRole('region', { name });
const current = (region: Locator): Locator => region.locator('button[aria-current="true"]');

/** The dot says so and the slide is there. */
async function expectSlide(region: Locator, name: string): Promise<void> {
  await expect(current(region)).toHaveAccessibleName(name, { timeout: PAST_A_SLIDE });
  await expect(region.getByRole('heading', { level: 3, name, exact: true })).toBeInViewport({ ratio: 1 });
}

/** The cookie banner answered: on a phone it stands over the dots, and a press there would first scroll the slide away. */
test.beforeEach(async ({ page, baseURL }) => {
  await page.context().addCookies([
    {
      name: 'easyesg_cookie_choice',
      value: `${randomUUID()}~${COOKIE_POLICY_VERSION_IN_FORCE}~${Date.now()}`,
      url: baseURL,
    },
  ]);
  await page.setViewportSize(PHONE);
});

test('the steps play one lap by themselves, end on the first and offer to play again', async ({ page }) => {
  await page.goto('/');
  const steps = band(page, 'Patru pași');
  await steps.scrollIntoViewIfNeeded();
  await steps.getByRole('list').first().hover();

  for (const step of ['Răspundeți la ce vi se aplică', 'Verificați raportul', 'Trimiteți-l', 'Descrieți compania']) {
    await expectSlide(steps, step);
  }
  await expect(steps.getByRole('button', { name: 'Redare' })).toBeVisible();
});

test('a step the reader chooses stays', async ({ page }) => {
  await page.goto('/');
  const steps = band(page, 'Patru pași');
  await steps.scrollIntoViewIfNeeded();
  await steps.getByRole('button', { name: 'Verificați raportul' }).click();

  await expectSlide(steps, 'Verificați raportul');
  await expect(steps.getByRole('button', { name: 'Redare' })).toBeVisible();
  await page.waitForTimeout(PAST_A_SLIDE);
  await expectSlide(steps, 'Verificați raportul');
});

test('the topics wait for the reader, and have nothing to play', async ({ page }) => {
  await page.goto('/');
  const topics = band(page, 'Unsprezece teme de parcurs');
  await topics.scrollIntoViewIfNeeded();
  await expect(topics.getByRole('button')).toHaveCount(5);

  await page.waitForTimeout(PAST_A_SLIDE);
  await expectSlide(topics, 'Compania');

  await topics.getByRole('button', { name: 'Guvernanță' }).click();
  await expectSlide(topics, 'Guvernanță');
});

test('nothing plays for a reader who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const steps = band(page, 'Patru pași');
  await steps.scrollIntoViewIfNeeded();

  await expect(steps.getByRole('button')).toHaveCount(4);
  await page.waitForTimeout(PAST_A_SLIDE);
  await expectSlide(steps, 'Descrieți compania');
});

test('a wide frame shows every step and topic at once, with no controls', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  await expect(band(page, 'Patru pași').getByRole('button')).toHaveCount(0);
  await expect(band(page, 'Unsprezece teme de parcurs').getByRole('button')).toHaveCount(0);
});

test('axe finds no violations with a slide part of the way in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const name of ['Patru pași', 'Unsprezece teme de parcurs']) {
    const region = band(page, name);
    await region.scrollIntoViewIfNeeded();
    await region.getByRole('button').nth(1).click();
    await expect(region.getByRole('button').nth(1)).toHaveAttribute('aria-current', 'true');
    const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(results.violations).toEqual([]);
  }
});
