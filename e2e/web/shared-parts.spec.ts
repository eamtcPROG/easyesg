import AxeBuilder from '@axe-core/playwright';
import { buildSpecimens, type SpecimenFiles } from '../../packages/ui/specimens/build';
import { expect, test, type Page } from '../support/test';
import { settleAnimations } from './support/animations';

/**
 * The design review's shared parts in a real browser, each in its states (task 286; `design_spec.md` §11.5) — **axe in
 * both schemes, and the layout promises no unit spec can see**: jsdom computes neither a colour nor a box.
 *
 * A part may have no screen yet, so the page is `packages/ui/specimens`, bundled in memory from the components' own sources
 * and answered by this file at an address nothing listens on. A part that gains a screen is scanned there too, with
 * the app's words in it.
 */
const ORIGIN = 'http://specimens.test';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const FRAMES = { wide: { width: 1440, height: 900 }, compact: { width: 390, height: 844 } } as const;

let files: SpecimenFiles;

test.beforeAll(async () => {
  files = await buildSpecimens();
});

/** The page's own name: a record card on it is drawn with its title, as on its screen, so the page holds several `<h1>`s. */
const title = (page: Page) => page.getByRole('heading', { level: 1, name: 'The design review’s parts' });

const open = async (page: Page) => {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    const file = files.get(pathname === '/' ? '/index.html' : pathname);
    if (file === undefined) return route.fulfill({ status: 404 });
    return route.fulfill({
      contentType: file.contentType,
      body: typeof file.body === 'string' ? file.body : Buffer.from(file.body),
    });
  });
  await page.goto(ORIGIN);
  await expect(title(page)).toBeVisible();
  await settleAnimations(page);
};

for (const colorScheme of ['light', 'dark'] as const) {
  for (const [frame, viewport] of Object.entries(FRAMES)) {
    test(`axe finds no violations in the shared parts — ${colorScheme}, ${frame}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize(viewport);
      await open(page);

      const scan = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(scan.violations).toEqual([]);

      // The phone's list is drawn only while it is open, in a popover of its own. **One rule is off for it**: axe asks a
      // scrolling region to be reachable by Tab, and a listbox is moved through by the arrow keys, which scroll it —
      // the ARIA pattern, whose exemption axe gives the listbox but not the viewport Radix puts inside it.
      await page.getByRole('combobox', { name: 'Country code' }).first().click();
      await expect(page.getByRole('option', { name: /Moldova/ })).toBeVisible();
      await settleAnimations(page);
      const list = await new AxeBuilder({ page })
        .include('[role="listbox"]')
        .withTags(WCAG)
        .disableRules(['scrollable-region-focusable'])
        .analyze();
      expect(list.violations).toEqual([]);
      await page.keyboard.press('Escape');

      // The search's list is drawn only while it is open too, with its icons and the note at its foot (task 292).
      await page.getByRole('combobox', { name: 'Find the address' }).first().click();
      await expect(page.getByRole('option', { name: /Orhei/ })).toBeVisible();
      await settleAnimations(page);
      const matches = await new AxeBuilder({ page })
        .include('[role="dialog"]')
        .withTags(WCAG)
        .disableRules(['scrollable-region-focusable'])
        .analyze();
      expect(matches.violations).toEqual([]);
      await page.keyboard.press('Escape');

      // So are the dialogue and the account menu (task 288), each on a surface the page itself never shows.
      await page.getByRole('button', { name: 'Lock the period' }).click();
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await settleAnimations(page);
      const dialogue = await new AxeBuilder({ page }).include('[role="alertdialog"]').withTags(WCAG).analyze();
      expect(dialogue.violations).toEqual([]);
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: /^Your account/ }).click();
      await page.getByRole('menuitem', { name: /^Appearance/ }).press('Enter');
      await expect(page.getByRole('menuitemradio', { name: 'Automatic' })).toBeVisible();
      await settleAnimations(page);
      const menu = await new AxeBuilder({ page }).include('[role="menu"]').withTags(WCAG).analyze();
      expect(menu.violations).toEqual([]);
    });
  }
}

test('the back bar stays in view, and below the compact boundary keeps the way back alone', async ({ page }) => {
  await page.setViewportSize(FRAMES.wide);
  await open(page);
  const back = page.getByRole('link', { name: 'Back to Reports' });
  const trail = page.getByRole('navigation', { name: 'Breadcrumb' });
  const atRest = await back.boundingBox();

  // At the region's top and in line with the page's gutter, with the heading clear beneath it.
  const heading = await title(page).boundingBox();
  expect(atRest?.y).toBe(0);
  expect(atRest?.x).toBe(heading?.x);
  expect(heading?.y).toBeGreaterThan((atRest?.y ?? 0) + (atRest?.height ?? 0));

  await page.getByRole('heading', { name: 'Figure tile' }).scrollIntoViewIfNeeded();
  await expect(trail).toBeInViewport();
  expect(await back.boundingBox()).toEqual(atRest);

  await page.setViewportSize(FRAMES.compact);
  await expect(back).toBeInViewport();
  await expect(trail).toBeHidden();
});

test('every row’s control in a list card is one width and 32px tall, and a date keeps its line', async ({ page }) => {
  await page.setViewportSize(FRAMES.wide);
  await open(page);
  const table = page.getByRole('table', { name: 'Clients and their reports' });

  const boxes = await Promise.all(
    ['Open', 'See the report'].map((name) => table.getByRole('button', { name, exact: true }).boundingBox()),
  );
  expect(boxes[0]?.width).toBe(boxes[1]?.width);
  expect(boxes[0]?.x).toBe(boxes[1]?.x);
  expect(boxes.map((box) => box?.height)).toEqual([32, 32]);

  const date = table.getByRole('cell', { name: 'January 31, 2027' });
  expect(await date.evaluate((cell) => cell.getClientRects().length && getComputedStyle(cell).whiteSpace)).toBe('nowrap');
});

for (const [frame, viewport] of Object.entries(FRAMES)) {
  test(`no shared part scrolls the page sideways — ${frame}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await open(page);
    const overflow = await page.getByRole('main').evaluate((main) => main.scrollWidth - main.clientWidth);
    expect(overflow).toBe(0);
  });
}
