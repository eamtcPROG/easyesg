import { expect, test, type Browser, type BrowserContext, type Page } from '../support/test';
import {
  cleanupAccounts,
  cleanupOrganizations,
  grantMembership,
  organizationIdsForAccount,
  seedReport,
  verificationTokenFor,
} from './support/db';

/**
 * Report requests in a real browser (task 247.2; FR-221, FR-222; UC-225 … UC-227).
 *
 * **Two tenants, two browser contexts, and every write through the shipped routes** but the company and its report, which
 * no route of this journey reaches: the monitor is founded from S-04, asks for access from S-45 and for a report on S-46;
 * the company grants and names on S-16 and writes on S-07. What it proves that the unit specs cannot: that an ask sent
 * from S-46 lands on the company's S-16 with its year, scope and due date; that the company's report of that year is the
 * one offered; that S-46 then reads *report chosen* and never which; and that S-07 names the organization reading it.
 */
const RUN_PREFIX = `e2e-web-requests-${process.pid}-${Date.now()}`;
const addressFor = (label: string) => `${RUN_PREFIX}-${label}@example.md`;
const PASSWORD = 'Parola123!';

const organizations: string[] = [];
const founders: string[] = [];

test.afterAll(async () => {
  for (const email of founders) organizations.push(...(await organizationIdsForAccount(email)));
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

async function registerAndVerify(page: Page, input: { email: string; given: string; family: string }): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('Prenume').fill(input.given);
  await page.getByLabel('Nume de familie').fill(input.family);
  await page.getByLabel('E-mail de serviciu').fill(input.email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox', { name: /Am citit și accept/ }).check();
  await page.getByRole('button', { name: 'Creați contul' }).click();
  await page.waitForURL('**/verify');
  await page.goto(`/verify?token=${await verificationTokenFor(input.email)}`);
  await page.getByRole('button', { name: 'Confirmați adresa' }).click();
  await expect(page.getByText('Adresa este confirmată')).toBeVisible();
}

async function signIn(page: Page, input: { email: string; landing: string }): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(input.email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL(`**/${input.landing}`);
}

/** The monitor, founded from S-04 in a browser context of its own, its administrator signed in there. */
async function foundMonitor(browser: Browser, name: string): Promise<{ context: BrowserContext; page: Page }> {
  const email = addressFor('bank');
  founders.push(email);
  const context = await browser.newContext();
  const page = await context.newPage();
  await registerAndVerify(page, { email, given: 'Ana', family: 'Popescu' });
  await signIn(page, { email, landing: 'create-organization' });
  await page.getByRole('radio', { name: 'O organizație care își urmărește clienții' }).check();
  await page.getByLabel('Denumirea organizației').fill(name);
  await page.getByRole('button', { name: 'Creați organizația' }).click();
  await page.waitForURL(/\/monitor\/clients$/u);
  return { context, page };
}

test('a monitor asks for a report, the company names it, and S-07 says who reads it (task 247.2)', async ({
  page,
  browser,
}) => {
  // The company, with its 2026 report. Nobody follows it yet.
  const companyEmail = addressFor('company');
  await registerAndVerify(page, { email: companyEmail, given: 'Elena', family: 'Rusu' });
  const companyName = `${RUN_PREFIX} Lactate Ștefănești SRL`;
  const companyId = await grantMembership({ email: companyEmail, organizationName: companyName });
  organizations.push(companyId);
  // A name no part of the company's, so S-46 naming the report could not hide inside the client's cell.
  const entityName = `${RUN_PREFIX} Fabrica de brânzeturi`;
  const reportId = await seedReport({ organizationId: companyId, name: entityName, fiscalYear: 2026 });
  await signIn(page, { email: companyEmail, landing: 'home' });

  // The monitor asks for access from S-45, and the company grants it on S-16.
  const monitorName = `${RUN_PREFIX} Banca Verde`;
  const monitor = await foundMonitor(browser, monitorName);
  await monitor.page.goto('/monitor/clients/add');
  await monitor.page.getByLabel('Denumirea companiei în easyESG').fill(companyName);
  await monitor.page.getByLabel('E-mailul unui administrator al companiei').fill(companyEmail);
  await monitor.page.getByRole('button', { name: 'Trimiteți cererea' }).click();
  await expect(monitor.page.getByText('Cererea a ajuns la companie')).toBeVisible();

  await page.goto('/organization/users');
  const region = page.getByRole('region', { name: 'Acces pentru monitorizare' });
  const bank = region.getByRole('listitem').filter({ hasText: monitorName });
  await bank.getByRole('button', { name: 'Răspundeți la cerere…' }).click();
  await page
    .getByRole('dialog', { name: `Cerere de la ${monitorName}` })
    .getByRole('button', { name: 'Acordați acces doar pentru citire' })
    .click();
  await expect(bank.getByText('Niciunul deocamdată', { exact: false })).toBeVisible();

  // UC-225 — S-46, empty, asks the one granted company for its 2026 Basic report.
  await monitor.page.goto('/monitor/requests');
  // First use offers the ask twice, the toolbar's and the empty state's, as S-44 does; the empty state's is taken.
  const firstUse = monitor.page.getByRole('status').filter({ hasText: 'Nicio cerere deocamdată' });
  await expect(firstUse).toBeVisible();
  await expect(monitor.page.getByRole('button', { name: 'Cereți un raport' })).toHaveCount(2);
  await firstUse.getByRole('button', { name: 'Cereți un raport' }).click();
  const ask = monitor.page.getByRole('dialog', { name: 'Cereți un raport' });
  await ask.getByRole('checkbox', { name: companyName }).check();
  await ask.getByLabel('Anul de raportare').fill('2026');
  await ask.getByRole('combobox', { name: 'Conținutul raportului' }).click();
  await monitor.page.getByRole('option', { name: 'Modulul de bază', exact: true }).click();
  const dueYear = new Date().getUTCFullYear() + 1;
  await ask.getByLabel('Termen').fill(`${dueYear}-04-30`);
  await ask.getByRole('button', { name: 'Trimiteți cererea' }).click();
  await expect(monitor.page.getByText('Cererea a fost trimisă')).toBeVisible();
  const asked = monitor.page.getByRole('row').filter({ hasText: companyName });
  await expect(asked.getByText('Se așteaptă răspunsul')).toBeVisible();

  // UC-227 — the request is on the company's S-16, and its 2026 report is the one it names.
  await page.reload();
  await expect(bank.getByText('Raportul pe 2026 · Modulul de bază')).toBeVisible();
  await bank.getByRole('button', { name: 'Numiți un raport…' }).click();
  const naming = page.getByRole('dialog', { name: `Raportul pentru ${monitorName}` });
  await expect(naming.getByText('inclusiv răspunsurile încă nefinalizate', { exact: false })).toBeVisible();
  await naming.getByRole('combobox', { name: 'Raportul', exact: true }).click();
  await page.getByRole('option', { name: `${entityName} · 2026 · Modulul de bază` }).click();
  await naming.getByRole('button', { name: 'Numiți acest raport' }).click();
  await expect(bank.getByText(`Ați numit: ${entityName}, 2026 · Modulul de bază`)).toBeVisible();

  // FR-222 — S-07 names the organization that reads the report as it is filled in.
  await page.goto(`/reports/${reportId}/B1`);
  // Within the step's main region: a boundary streamed late is first written outside it, hidden, until React swaps it in.
  const step = page.getByRole('main');
  await expect(step.getByText('O organizație urmărește acest raport')).toBeVisible();
  await expect(step.getByText(`${monitorName} poate citi acest raport`, { exact: false })).toBeVisible();

  // And S-46 reads that a report was chosen — never which.
  await monitor.page.reload();
  await expect(asked.getByText('Raport ales de companie')).toBeVisible();
  await expect(asked.getByText(entityName)).toHaveCount(0);
  await monitor.context.close();
});
