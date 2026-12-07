import { expect, test, type Browser, type BrowserContext, type Page } from '../support/test';
import { cleanupAccounts, cleanupOrganizations, grantMembership, organizationIdsForAccount, verificationTokenFor } from './support/db';

/**
 * S-16's *Monitoring access* in a real browser (task 246.2; FR-218 … FR-220; UC-221 … UC-223).
 *
 * **Two tenants, two browser contexts, and every write through the shipped routes** but the company itself, which no
 * route of a journey about access reaches: each monitor is founded from S-04 and asks from S-45, the company answers and
 * revokes on S-16. What it proves that the unit specs cannot: that a request sent from S-45 lands on the company's
 * S-16 naming who sent it, that a decline keeps its reason, that a grant's last day and
 * the officers able to open the report are read from inside the monitor, that granted access names no report until one
 * is named (task 247), and that the revocation takes the entry off the region while the record of openings stays.
 */
const RUN_PREFIX = `e2e-web-monitoring-${process.pid}-${Date.now()}`;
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

async function askFor(page: Page, input: { companyName: string; companyEmail: string }): Promise<void> {
  await page.goto('/monitor/clients/add');
  await page.getByLabel('Denumirea companiei în easyESG').fill(input.companyName);
  await page.getByLabel('E-mailul unui administrator al companiei').fill(input.companyEmail);
  await page.getByRole('button', { name: 'Trimiteți cererea' }).click();
  await expect(page.getByText('Cererea a ajuns la companie')).toBeVisible();
}

const monitorRegion = (page: Page) => page.getByRole('region', { name: 'Acces pentru monitorizare' });

/** A monitor founded from S-04 in a browser context of its own, its administrator signed in there. */
async function foundMonitor(
  browser: Browser,
  input: { label: string; given: string; family: string; name: string },
): Promise<{ context: BrowserContext; page: Page }> {
  const email = addressFor(input.label);
  founders.push(email);
  const context = await browser.newContext();
  const page = await context.newPage();
  await registerAndVerify(page, { email, given: input.given, family: input.family });
  await signIn(page, { email, landing: 'create-organization' });
  await page.getByRole('radio', { name: 'O organizație care își urmărește clienții' }).check();
  await page.getByLabel('Denumirea organizației').fill(input.name);
  await page.getByRole('button', { name: 'Creați organizația' }).click();
  await page.waitForURL(/\/monitor\/clients$/u);
  return { context, page };
}

test('a company declines one monitor with a reason, grants another read-only to a last day and revokes it (task 246.2)', async ({
  page,
  browser,
}) => {
  // The company, on the platform already: its administrator and its organization. Nobody has asked yet.
  const companyEmail = addressFor('company');
  await registerAndVerify(page, { email: companyEmail, given: 'Elena', family: 'Rusu' });
  const companyName = `${RUN_PREFIX} Lactate Ștefănești SRL`;
  organizations.push(await grantMembership({ email: companyEmail, organizationName: companyName }));
  await signIn(page, { email: companyEmail, landing: 'home' });
  await page.goto('/organization/users');
  const region = monitorRegion(page);
  await expect(region.getByText('Nicio organizație nu a cerut să vă urmărească raportarea')).toBeVisible();
  await expect(region.getByRole('heading', { name: 'Cine v-a deschis raportul' })).toHaveCount(0);

  // Two monitors, each founded from S-04 in its own context, ask from S-45.
  const grantedName = `${RUN_PREFIX} Banca Verde`;
  const declinedName = `${RUN_PREFIX} Fondul Nord`;
  const granted = await foundMonitor(browser, { label: 'bank', given: 'Ana', family: 'Popescu', name: grantedName });
  const refused = await foundMonitor(browser, { label: 'fund', given: 'Victor', family: 'Moraru', name: declinedName });
  await askFor(granted.page, { companyName, companyEmail });
  await askFor(refused.page, { companyName, companyEmail });

  // UC-222 — both requests are on the company's S-16, each naming who asked, and nobody has opened anything.
  await page.reload();
  const bank = region.getByRole('listitem').filter({ hasText: grantedName });
  const fund = region.getByRole('listitem').filter({ hasText: declinedName });
  await expect(bank.getByText('Așteaptă răspunsul dumneavoastră')).toBeVisible();
  await expect(bank.getByText('Cerut de Ana Popescu', { exact: false })).toBeVisible();
  await expect(fund.getByText('Cerut de Victor Moraru', { exact: false })).toBeVisible();
  await expect(region.getByText('Încă nimeni din aceste organizații nu v-a deschis raportul.')).toBeVisible();

  // The fund is declined with a reason the company keeps on the page.
  await fund.getByRole('button', { name: 'Răspundeți la cerere…' }).click();
  const decline = page.getByRole('dialog', { name: `Cerere de la ${declinedName}` });
  await expect(decline.getByText('doar raportul pe care îl numiți', { exact: false })).toBeVisible();
  await decline.getByLabel('Motivul refuzului (opțional)').fill('Nu lucrăm încă cu acest fond.');
  await decline.getByRole('button', { name: 'Refuzați' }).click();
  await expect(region.getByText(`Cererea de la ${declinedName} a fost refuzată`)).toBeVisible();
  await expect(fund.getByText('Refuzat pe', { exact: false })).toBeVisible();
  await expect(fund.getByRole('definition').filter({ hasText: 'Nu lucrăm încă cu acest fond.' })).toBeVisible();

  // UC-221 — the bank is granted read-only, until a last day.
  await bank.getByRole('button', { name: 'Răspundeți la cerere…' }).click();
  const grant = page.getByRole('dialog', { name: `Cerere de la ${grantedName}` });
  const lastYear = new Date().getUTCFullYear() + 1;
  await grant.getByLabel('Ultima zi de acces (opțional)').fill(`${lastYear}-06-30`);
  await grant.getByRole('button', { name: 'Acordați acces doar pentru citire' }).click();
  await expect(region.getByText(`${grantedName} are acces`)).toBeVisible();

  // FR-220 — granted access names no report yet, its last day, and the bank's administrator as able to open it.
  await expect(bank.getByText('Acces acordat')).toBeVisible();
  await expect(bank.getByText('Niciunul deocamdată', { exact: false })).toBeVisible();
  await expect(bank.getByRole('definition').filter({ hasText: String(lastYear) })).toBeVisible();
  await expect(bank.getByRole('definition').filter({ hasText: 'Ana Popescu' })).toBeVisible();

  // UC-223 — the revocation says what follows, and takes the bank off the region; the decline stays.
  await bank.getByRole('button', { name: `Mai multe pentru ${grantedName}` }).click();
  await page.getByRole('menuitem', { name: 'Retrageți accesul…' }).click();
  await expect(page.getByText('Evidența celor care v-au deschis raportul rămâne', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Retrageți accesul', exact: true }).click();
  await expect(region.getByText(`Accesul pentru ${grantedName} a fost retras`)).toBeVisible();
  await expect(bank).toHaveCount(0);
  await expect(fund).toHaveCount(1);
  await granted.context.close();
  await refused.context.close();
});
