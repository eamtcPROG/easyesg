import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
import { settleAnimations } from './support/animations';
import {
  cleanupAccounts,
  cleanupOrganizations,
  grantMembership,
  organizationIdsForAccount,
  seedOpenPeriod,
  seedReport,
  verificationTokenFor,
} from './support/db';
import { untilHydrated } from './support/hydration';
import { confirmFromAnotherDevice } from './support/session';

/**
 * A company's first report (task 312; FR-21, FR-24; `design_spec.md` S-05, S-39): from an organization founded a moment
 * ago to section B1, through the dashboard's card and one page.
 *
 * **Nothing is seeded on the journey itself**, because what it proves is that nothing has to exist first: a period
 * seeded for convenience would hide the step this removed. Which years are offered and what a refusal marks are unit
 * specs'; what one request writes is the api suite's. What only a browser shows is that the two screens are the whole
 * way, in every language, and that nothing on the page moves while the versions are read.
 */
const RUN_PREFIX = `e2e-web-first-report-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const founders: string[] = [];
const organizations: string[] = [];

test.afterAll(async () => {
  for (const email of founders) await cleanupOrganizations(await organizationIdsForAccount(email));
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

async function registered(page: Page, label: string): Promise<string> {
  const email = `${RUN_PREFIX}-${label}@example.md`;
  await page.goto('/register');
  await page.getByLabel('Prenume').fill('Ana');
  await page.getByLabel('Nume de familie').fill('Rusu');
  await page.getByLabel('E-mail de serviciu').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox', { name: /Am citit și accept/ }).check();
  await page.getByRole('button', { name: 'Creați contul' }).click();
  await page.waitForURL('**/verify');
  await confirmFromAnotherDevice(page, await verificationTokenFor(email));
  return email;
}

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
}

/** Founds a company through S-04, as a person does, and is left on S-05. */
async function foundedCompany(page: Page, input: { readonly label: string; readonly name: string }): Promise<void> {
  const email = await registered(page, input.label);
  founders.push(email);
  await signIn(page, email);
  await page.waitForURL('**/create-organization');
  await page.getByLabel('Denumirea companiei').fill(input.name);
  await page.getByLabel(/E-mail pentru mesajele easyESG/).fill(email);
  await page.getByRole('button', { name: 'Creați organizația' }).click();
  await page.waitForURL('**/home');
}

/** Signs in a member of an organization the test seeds, in the role it names. */
async function member(page: Page, input: { readonly label: string; readonly role?: 'editor' | 'viewer' }): Promise<string> {
  const email = await registered(page, input.label);
  const organizationId = await grantMembership({
    email,
    organizationName: `${RUN_PREFIX}-${input.label}`,
    ...(input.role ? { role: input.role } : {}),
  });
  organizations.push(organizationId);
  await signIn(page, email);
  await page.waitForURL('**/home');
  return organizationId;
}

const scan = async (page: Page) => {
  await page.waitForLoadState('networkidle');
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme });
    await settleAnimations(page);
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations).toEqual([]);
  }
};

/** Every word the journey reads, in the language it reads it in — separately authored, so each is held here. */
const JOURNEYS = [
  {
    locale: 'ro',
    card: 'Primul dumneavoastră raport',
    start: 'Începeți primul raport',
    title: 'Raport nou',
    company: 'Compania',
    year: 'Anul',
    missing: 'Alegeți anul pentru care se face raportul.',
    waits: 'Versiunile apar aici după ce alegeți anul.',
    dates: /^1 ianuarie\s–\s31 decembrie 2026$/u,
    due: 'Termenul de finalizare (opțional)',
    create: 'Creați raportul',
  },
  {
    locale: 'en',
    card: 'Your first report',
    start: 'Start your first report',
    title: 'New report',
    company: 'Company',
    year: 'Year',
    missing: 'Choose the year the report is for.',
    waits: 'The versions appear here once you choose the year.',
    dates: /^January 1\s–\sDecember 31, 2026$/u,
    due: 'Due date (optional)',
    create: 'Create the report',
  },
  {
    locale: 'ru',
    card: 'Ваш первый отчёт',
    start: 'Начать первый отчёт',
    title: 'Новый отчёт',
    company: 'Компания',
    year: 'Год',
    missing: 'Выберите год, за который составляется отчёт.',
    waits: 'Версии появятся здесь, когда вы выберете год.',
    dates: /^1 января\s–\s31 декабря 2026/u,
    due: 'Срок готовности (необязательно)',
    create: 'Создать отчёт',
  },
] as const;

for (const words of JOURNEYS) {
  test(`a company founded a moment ago starts its first report from the dashboard, on one page — ${words.locale}`, async ({
    page,
  }) => {
    const name = `${RUN_PREFIX} Brutăria ${words.locale}`;
    await foundedCompany(page, { label: `founder-${words.locale}`, name });
    await page.goto(`/${words.locale}/home`);

    await expect(page.getByRole('heading', { name: words.card, level: 2 })).toBeVisible();
    await scan(page);
    await page.getByRole('link', { name: words.start, exact: true }).click();
    await page.waitForURL('**/reports/new');

    // The company is stated: there is one, so nothing is asked about it.
    await expect(page.getByRole('heading', { name: words.title, level: 1 })).toBeVisible();
    await expect(page.getByRole('region', { name: words.company }).getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: words.company }).getByRole('radio')).toHaveCount(0);
    await expect(page.getByText(words.waits, { exact: true })).toBeVisible();
    await scan(page);

    // Pressed too early, it says what is missing and puts the reader there.
    const create = page.getByRole('button', { name: words.create, exact: true });
    await untilHydrated(create);
    await create.click();
    await expect(page.getByText(words.missing, { exact: true })).toHaveCount(1);
    await expect(page.getByRole('radiogroup', { name: words.year }).getByRole('radio').first()).toBeFocused();

    await page.getByRole('radio', { name: '2026', exact: true }).check();
    await expect(page.getByText(words.missing, { exact: true })).toHaveCount(0);
    await expect(page.getByText(words.dates)).toBeVisible();
    await expect(page.getByLabel(words.due)).toHaveValue('');
    // DR-4's two pins, on the screen before the report exists.
    await expect(page.getByText('1.3.0', { exact: true })).toHaveCount(1);
    await expect(page.getByText('2026-05-01', { exact: true })).toHaveCount(1);
    await scan(page);

    await create.click();
    await page.waitForURL(/\/reports\/[0-9a-f-]+\/B1$/u);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('B1');
  });
}

test('the year opens with the dates and the due date given for it, and the choice survives a reload', async ({ page }) => {
  await foundedCompany(page, { label: 'dates', name: `${RUN_PREFIX} Cofetăria` });
  await page.goto('/reports/new');

  const year = page.getByRole('radio', { name: '2026', exact: true });
  await untilHydrated(year);
  await year.check();
  await page.waitForURL(/\/reports\/new\?entity=[0-9a-f-]+&year=2026$/u);
  await page.reload();
  await expect(year).toBeChecked();

  const change = page.getByRole('button', { name: 'Modificați perioada' });
  await untilHydrated(change);
  await change.click();
  const start = page.getByLabel('Prima zi a perioadei');
  const end = page.getByLabel('Ultima zi a perioadei');
  await expect(start).toBeFocused();
  // The end before the start is said at the field, and the confirm goes nowhere.
  await end.fill('2025-03-31');
  await expect(page.getByText(/^Perioada se încheie înainte să înceapă\./u)).toHaveCount(1);
  await page.getByRole('button', { name: 'Creați raportul' }).click();
  await expect(end).toBeFocused();
  await expect(page).toHaveURL(/\/reports\/new/u);

  await start.fill('2026-04-01');
  await end.fill('2027-03-31');
  await page.getByLabel('Termenul de finalizare (opțional)').fill('2027-06-30');
  await page.getByRole('button', { name: 'Creați raportul' }).click();
  await page.waitForURL(/\/reports\/[0-9a-f-]+\/B1$/u);

  // The next report's page now lists that year with its report, and cannot be given it again (UX-13).
  await page.goto('/reports/new?year=2026');
  const taken = page.getByRole('radio', { name: '2026 Are deja raport', exact: true });
  await expect(taken).toBeDisabled();
  await expect(taken).not.toBeChecked();
  // And S-06 shows the period as it was opened.
  await page.goto('/reports');
  await expect(page.getByRole('row').filter({ hasText: 'Cofetăria' }).getByText('1 apr. 2026 – 31 mar. 2027')).toHaveCount(1);
});

test('what the company’s record lacks is given where its first report starts, and kept on the record', async ({ page }) => {
  const name = `${RUN_PREFIX} Patiseria`;
  await foundedCompany(page, { label: 'details', name });
  await page.goto('/reports/new?year=2026');

  const details = page.getByRole('region', { name: 'Datele companiei (opțional)' });
  const idno = details.getByLabel('IDNO', { exact: true });
  const create = page.getByRole('button', { name: 'Creați raportul' });
  await expect(details).toBeVisible();
  await untilHydrated(create);
  await scan(page);

  // A last digit that disagrees is said at the field, and is the one thing here that holds the report.
  await idno.fill('1003600158023');
  await create.click();
  await expect(idno).toBeFocused();
  await expect(idno).toHaveAttribute('aria-invalid', 'true');
  await scan(page);
  await idno.fill('1003600158022');
  await expect(idno).not.toHaveAttribute('aria-invalid', 'true');

  await details.getByRole('combobox', { name: 'Forma juridică' }).click();
  await page.getByRole('option', { name: 'Societate cu răspundere limitată (SRL)' }).click();
  await details.getByRole('combobox', { name: /Activitățile entității/u }).fill('10.71');
  await page.getByRole('option').filter({ hasText: '10.71' }).click();
  await expect(details.getByRole('list', { name: 'Activitățile alese' })).toContainText('10.71');

  await create.click();
  await page.waitForURL(/\/reports\/[0-9a-f-]+\/B1$/u);
  // B1 opens on them, the form by EFRAG's name for it, and nobody was sent to the company's page to put them there.
  await expect(page.getByRole('combobox', { name: 'Forma juridică a întreprinderii' })).toHaveText(
    'Societate cu răspundere limitată',
  );
  await expect(page.getByRole('group', { name: 'Codurile de clasificare sectorială NACE' })).toContainText(
    'Fabricarea pâinii',
  );

  // The record holds all three, so the next report asks for none of them.
  await page.goto('/entities');
  await page.getByRole('row').filter({ hasText: name }).getByRole('link', { name: /^Deschideți/u }).click();
  await expect(page.getByLabel('IDNO', { exact: true })).toHaveValue('1003600158022');
  await page.goto('/reports/new');
  await expect(page.getByRole('region', { name: 'Compania', exact: true })).toBeVisible();
  await expect(details).toHaveCount(0);
});

test('nothing on the page moves while the versions are read', async ({ page }) => {
  await foundedCompany(page, { label: 'still', name: `${RUN_PREFIX} Moara` });
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route('**/api/v1/periods/versions?**', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/reports/new');
  const year = page.getByRole('radio', { name: '2026', exact: true });
  await untilHydrated(year);
  await year.check();

  const pins = page.getByRole('region', { name: 'Versiunile la care se fixează raportul' });
  await expect(pins.locator('[aria-busy="true"]')).toHaveCount(1);
  const waiting = await pins.boundingBox();
  answer();
  await expect(pins.getByText('1.3.0', { exact: true })).toBeVisible();
  expect(await pins.boundingBox()).toEqual(waiting);
});

test('an editor starts a report in a year already open, and is told who opens the others', async ({ page }) => {
  const organizationId = await member(page, { label: 'editor', role: 'editor' });
  const name = `${RUN_PREFIX}-Editată`;
  await seedReport({ organizationId, name: `${name}-2025`, fiscalYear: 2025 });

  // A company with nothing open: that, and who opens a year — no list, and nothing that would be refused.
  await page.goto('/reports/new');
  const years = page.getByRole('region', { name: 'Anul' });
  const none = years.getByText('Niciun an nu este deschis pentru un raport nou. Un administrator al organizației poate deschide unul.');
  await expect(none).toBeVisible();
  await expect(years.getByRole('radio')).toHaveCount(0);
  // The company's record is an administrator's to complete, so its gaps are not asked of an editor (task 314).
  await expect(page.getByRole('region', { name: 'Datele companiei (opțional)' })).toHaveCount(0);
  const create = page.getByRole('button', { name: 'Creați raportul' });
  await untilHydrated(create);
  await create.click();
  await expect(none).toBeFocused();

  // One an administrator has opened is offered with its dates stated.
  const { entityId } = await seedOpenPeriod({ organizationId, name });
  await page.goto(`/reports/new?entity=${entityId}`);
  await expect(years.getByRole('radio')).toHaveCount(1);
  await expect(years.getByText('Ceilalți ani îi deschide un administrator al organizației.')).toBeVisible();
  await page.getByRole('radio', { name: '2026', exact: true }).check();
  await expect(years.getByText(/^1 ianuarie\s–\s31 decembrie 2026$/u)).toBeVisible();
  await expect(years.getByRole('button')).toHaveCount(0);
  await expect(years.getByLabel('Termenul de finalizare (opțional)')).toHaveCount(0);
  await create.click();
  await page.waitForURL(/\/reports\/[0-9a-f-]+\/B1$/u);
});

test('a view-only member of a company with nothing yet is shown what a report is, and no button (FR-25)', async ({ page }) => {
  await member(page, { label: 'viewer', role: 'viewer' });
  await expect(page.getByText('Încă nu aveți niciun raport', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Începeți primul raport' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Raport nou' })).toHaveCount(0);
});
