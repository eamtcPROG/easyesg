import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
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
 * A row taken off a report's list, in a real browser (task 313; `architecture.md` §12.5.6's task-313 row).
 *
 * **What only this level can show is that it is gone**: from the step read again after it, from B5, which asks about the
 * same sites on a page of its own, and after a reload — where until this task a site added by mistake and touched once
 * stood for good. And that a site with an invoice line behind it is kept, in the words the api refuses it with.
 */
const RUN_PREFIX = `e2e-web-rows-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const CITY = 'Localitatea amplasamentului';
const ADD_SITE = 'Adăugați un amplasament';
const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

/** Signs a new editor in on a report whose company has two sites, and opens its B1. */
async function openedOnSites(page: Page, label: string): Promise<{ organizationId: string; reportId: string }> {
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
    sites: [
      { name: 'Hala', locality: 'Bălți' },
      { name: 'Depozit', locality: 'Orhei' },
    ],
  });

  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/home');
  await openB1(page, reportId);
  return { organizationId, reportId };
}

const openB1 = async (page: Page, reportId: string) => {
  await page.goto(`/reports/${reportId}/B1`);
  await untilHydrated(page.getByRole('textbox', { name: CITY }).first());
};
const sites = (page: Page) => page.getByRole('group', { name: /^Amplasament \d/ });
const remove = (page: Page, row: string) => page.getByRole('button', { name: `Eliminați: ${row}`, exact: true });

const scan = async (page: Page) => {
  await settleAnimations(page);
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(violations).toEqual([]);
};

test('a site added by mistake goes at once, and one with answers goes from B1, from B5 and for good', async ({ page }) => {
  const { organizationId, reportId } = await openedOnSites(page, 'remove');
  await expect(sites(page)).toHaveCount(2);

  // Pressed by mistake: nothing is asked, and the keyboard is left where the press was made.
  await page.getByRole('button', { name: ADD_SITE }).click();
  await expect(sites(page)).toHaveCount(3);
  await remove(page, 'Amplasament 3').click();
  await expect(sites(page)).toHaveCount(2);
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: ADD_SITE })).toBeFocused();
  await scan(page);

  // Touched once before the mistake was seen: the press on *Remove* lands though it also ends the typing, and the site
  // goes with what was typed in it.
  await page.getByRole('button', { name: ADD_SITE }).click();
  await page.getByRole('textbox', { name: CITY }).nth(2).fill('Cahul');
  await remove(page, 'Amplasament 3').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminați amplasamentul' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(sites(page)).toHaveCount(2);

  // The first site's answers, stored on arrival from the company's record.
  const cityOf = (ordinal: number) => disclosureValueOf({ organizationId, reportId, elementKey: 'CityOfSite', ordinal });
  await expect.poll(async () => (await cityOf(0))?.valueText, { timeout: 15_000 }).toBe('Bălți');

  await remove(page, 'Amplasament 1 — Hala').click();
  const dialogue = page.getByRole('alertdialog', { name: 'Eliminați acest amplasament?' });
  await expect(dialogue.getByText('Amplasament 1 — Hala')).toBeVisible();
  await expect(dialogue.getByText('Fișa companiei și celelalte rapoarte rămân neschimbate.')).toBeVisible();
  await scan(page);
  await dialogue.getByRole('button', { name: 'Eliminați amplasamentul' }).click();

  await expect(dialogue).toHaveCount(0);
  await expect(sites(page)).toHaveCount(1);
  await expect(page.getByRole('group', { name: 'Amplasament 1 — Depozit' })).toBeVisible();
  await expect(page.getByRole('button', { name: ADD_SITE })).toBeFocused();
  expect((await cityOf(0))?.valueText).toBeNull();
  expect((await cityOf(1))?.valueText).toBe('Orhei');

  // Gone from the step read again, and from the other step that asks about the same sites.
  await openB1(page, reportId);
  await expect(sites(page)).toHaveCount(1);
  await expect(page.getByRole('textbox', { name: CITY })).toHaveValue('Orhei');
  await page.goto(`/reports/${reportId}/B5`);
  await expect(page.getByRole('group', { name: 'Amplasament 1 — Depozit' })).toBeVisible();
  await expect(sites(page)).toHaveCount(1);
});

test('the only site left is emptied, and the blank one in its place has nothing to remove', async ({ page }) => {
  const { reportId } = await openedOnSites(page, 'last');
  for (const name of ['Hala', 'Depozit']) {
    await remove(page, `Amplasament 1 — ${name}`).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminați amplasamentul' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  }
  const assertBlank = async () => {
    await expect(sites(page)).toHaveCount(1);
    await expect(page.getByRole('group', { name: 'Amplasament 1', exact: true })).toBeVisible();
    await expect(page.getByRole('textbox', { name: CITY })).toHaveValue('');
    await expect(page.getByRole('button', { name: /^Eliminați: Amplasament/ })).toHaveCount(0);
  };
  await assertBlank();
  await openB1(page, reportId);
  await assertBlank();
});

test('a site with an invoice line in the calculator is kept, and the refusal says what to do', async ({ page }) => {
  const { reportId } = await openedOnSites(page, 'lines');
  await page.goto(`/reports/${reportId}/calculator`);
  await page.getByRole('button', { name: 'Adăugați o sursă', exact: true }).click();
  const form = page.getByRole('region', { name: 'Adăugați o sursă' });
  await form.getByRole('combobox', { name: 'Ce este' }).click();
  await page.getByRole('option', { name: /^Gaze naturale/u }).click();
  await form.getByRole('combobox', { name: 'Care locație' }).click();
  await page.getByRole('option', { name: 'Hala', exact: true }).click();
  await form.getByRole('textbox', { name: 'Cifra de pe factura dumneavoastră' }).fill('1700');
  await form.getByRole('button', { name: 'Adăugați linia' }).click();
  await expect(form).toHaveCount(0);

  await openB1(page, reportId);
  await remove(page, 'Amplasament 1 — Hala').click();
  const dialogue = page.getByRole('alertdialog');
  await dialogue.getByRole('button', { name: 'Eliminați amplasamentul' }).click();
  await expect(dialogue.getByText(/Ștergeți mai întâi facturile lui din calculator/u)).toBeVisible();
  await scan(page);
  await dialogue.getByRole('button', { name: 'Păstrați-l' }).click();
  await expect(dialogue).toHaveCount(0);
  await expect(sites(page)).toHaveCount(2);
  await expect(page.getByRole('group', { name: 'Amplasament 1 — Hala' })).toBeVisible();
});
