import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
import { settleAnimations } from './support/animations';
import { cleanupAccounts, cleanupOrganizations, grantMembership, verificationTokenFor } from './support/db';
import { PASSWORD } from './support/second-factor';
import { accountTrigger } from './support/session';

/**
 * S-27 — profile, languages and notification preferences (task 52.3; UC-13, UC-14, UC-168), from the browser.
 *
 * What is worth a browser journey rather than a unit spec is what only the round trip shows: **a rename reaches the
 * global tier at once** — the session renewed by the save, not by the next rotation; **a new interface language
 * reloads the screen in it**, the one honest way to apply a language the address carries; **a switch-off survives a
 * reload**, so it reached the preferences' own table through the same save; and the ways in — the account menu and
 * S-26 — arrive where they say.
 */
const RUN_PREFIX = `task52-3-${process.pid}-${Date.now()}`;
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

/** Registration → verification → membership → sign-in, all through the shipped routes (S-28's journey's). */
async function signedIn(page: Page, label: string): Promise<string> {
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
  return email;
}

/** The strip beneath the name's two halves, as the reader's team sees them (task 289). */
const shownAs = (page: Page) => page.getByText('Echipa vă vede ca').locator('..');

test('the account menu leads to S-27, which shows the record and passes axe', async ({ page }) => {
  const email = await signedIn(page, 'menu');

  await accountTrigger(page, { email }).click();
  await page.getByRole('menuitem', { name: 'Profil', exact: true }).click();
  await page.waitForURL('**/account');

  await expect(page.getByRole('heading', { level: 1, name: 'Profil și preferințe' })).toBeVisible();
  // The account layout's rail in place of the band (§4.2, amended 24 Sep 2026): exactly one workspace navigation —
  // two would be the band drawn above the rail — and the account's half marking where the reader is.
  await expect(page.getByRole('navigation', { name: 'Secțiunile organizației' })).toHaveCount(1);
  await expect(
    page.getByRole('navigation', { name: 'Contul dumneavoastră' }).getByRole('link', { name: 'Profil', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.getByLabel('Prenume')).toHaveValue('Ana');
  // Exactly one control named for the address: the email language's select is named for what it is (found by this
  // journey — both were *E-mail*, which a screen reader could not tell apart either).
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue(email);
  // It is the name of the sign-in address, so it is read here and changed nowhere.
  await expect(page.getByLabel('E-mail', { exact: true })).not.toBeEditable();
  await expect(shownAs(page)).toHaveText('Echipa vă vede caAna Popescu');
  // A category nobody may switch off says where it arrives, in words, and offers no control (task 289).
  const reset = page.getByRole('table', { name: 'Notificările trimise întotdeauna' }).getByRole('row', { name: /Resetarea parolei/ });
  await expect(reset.getByText('Se trimite', { exact: true })).toHaveCount(1);
  await expect(reset.getByText('Nu se trimite', { exact: true })).toHaveCount(1);
  await expect(reset.getByRole('checkbox')).toHaveCount(0);

  await settleAnimations(page);
  const scan = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(scan.violations).toEqual([]);
});

test('a rename reaches the global tier at once, and the phone is kept in one spelling', async ({ page }) => {
  const email = await signedIn(page, 'rename');
  await page.goto('/account');

  await page.getByLabel('Prenume').fill('Ioana');
  await page.getByLabel('Funcția').fill('Contabilă-șefă');
  await page.getByLabel('Telefon').fill('069 123 456');
  await page.getByRole('button', { name: 'Salvați modificările' }).click();

  await expect(page.getByText('Profil salvat')).toBeVisible();
  await expect(shownAs(page)).toContainText('Ioana Popescu');
  // Read back as the api keeps it: the country's own zero gone, the calling code in the picker beside it.
  await page.reload();
  await expect(page.getByLabel('Telefon')).toHaveValue('69123456');
  await expect(page.getByRole('combobox', { name: 'Prefixul țării' })).toContainText('+373');
  await expect(accountTrigger(page, { email, displayName: 'Ioana Popescu' })).toBeVisible();
});

test('a phone number too short to be one is refused in the api’s own words, and nothing is saved', async ({ page }) => {
  await signedIn(page, 'phone');
  await page.goto('/account');

  await page.getByLabel('Funcția').fill('Controlor');
  await page.getByLabel('Telefon').fill('12');
  await page.getByRole('button', { name: 'Salvați modificările' }).click();

  await expect(page.getByText(/Numărul de telefon nu este un număr complet/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Funcția')).toHaveValue('');
});

/**
 * The partial write: the preferences are saved first, so a profile then refused leaves them written — the refusal is
 * shown, and a reload finds the switch kept and the refused profile field unchanged (task 52's close review).
 */
test('a switch saved beside a refused profile stays saved, and the refusal says why', async ({ page }) => {
  await signedIn(page, 'partial');
  await page.goto('/account');

  await page.getByRole('checkbox', { name: 'Mementouri — Prin e-mail' }).uncheck();
  await page.getByLabel('Telefon').fill('12');
  await page.getByRole('button', { name: 'Salvați modificările' }).click();

  await expect(page.getByText(/Numărul de telefon nu este un număr complet/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Mementouri — Prin e-mail' })).not.toBeChecked();
  await expect(page.getByLabel('Telefon')).toHaveValue('');
});

test('a switch-off survives a reload, and S-26 leads to it', async ({ page }) => {
  await signedIn(page, 'switch');
  await page.goto('/notifications');
  await page.getByRole('link', { name: 'Setările notificărilor' }).click();
  await page.waitForURL('**/account#notifications');

  await page.getByRole('checkbox', { name: 'Mementouri — Prin e-mail' }).uncheck();
  await page.getByRole('button', { name: 'Salvați modificările' }).click();
  await expect(page.getByText('Profil salvat')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Mementouri — Prin e-mail' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Mementouri — În aplicație' })).toBeChecked();
});

/**
 * One save carrying a switch and a new interface language: the preferences must be written before the profile, whose
 * write ends in a navigation — reversed, the switch would be lost without a word (task 52's close review). And the
 * language is remembered, not only navigated to: a bare address afterwards opens in it (OQ-32's cookie).
 */
test('a new interface language reloads the screen in it, keeps a switch saved with it, and is remembered', async ({ page }) => {
  await signedIn(page, 'language');
  await page.goto('/account');

  await page.getByRole('checkbox', { name: 'Mementouri — Prin e-mail' }).uncheck();
  await page.getByRole('combobox', { name: 'Limba interfeței' }).click();
  await page.getByRole('option', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Salvați modificările' }).click();

  await page.waitForURL('**/en/account');
  await expect(page.getByRole('heading', { level: 1, name: 'Profile and preferences' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Interface language' })).toHaveText(/English/);
  await expect(page.getByRole('checkbox', { name: 'Reminders — By email' })).not.toBeChecked();

  await page.goto('/home');
  await page.waitForURL('**/en/home');
});

/**
 * The menu a phone has in place of the rail (task 289): the pair is offered once at either width, the page's own name
 * on the closed menu, and it is closed again on the page it led to.
 */
test('on a phone the account’s two pages are a menu above the title, and the rail is gone', async ({ page }) => {
  await signedIn(page, 'phone-menu');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/account');

  const menu = page.getByRole('navigation', { name: 'Contul dumneavoastră' });
  await expect(menu).toHaveCount(1);
  await expect(page.getByRole('navigation', { name: 'Secțiunile organizației' })).toHaveCount(0);
  await expect(menu.getByRole('link')).toHaveCount(0);
  await settleAnimations(page);
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

  // The closed menu keeps its links in the document, so the page's name is there twice: the summary is what is pressed.
  await menu.locator('summary').click();
  await expect(menu.getByRole('link')).toHaveText(['Profil', 'Credențiale']);
  await expect(menu.getByRole('link', { name: 'Profil' })).toHaveAttribute('aria-current', 'page');

  await menu.getByRole('link', { name: 'Credențiale' }).click();
  await page.waitForURL('**/account/credentials');
  await expect(menu.getByRole('link')).toHaveCount(0);
  await expect(menu.locator('summary')).toHaveText('Credențiale');
});
