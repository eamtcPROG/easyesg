import { expect, test, type Page } from '../support/test';
import { addMember, cleanupAccounts, cleanupOrganizations, grantMembership, organizationIdsForAccount, verificationTokenFor } from './support/db';

/**
 * A monitoring organization's screens in a real browser (task 245.3; FR-213 … FR-217; `architecture.md` §12.5.6's
 * task-245 row (9)): S-04's third type, S-44's roster, S-45's two answers and S-16's officer limit.
 *
 * **Every write through the shipped routes** but the company the monitor follows and the officer's membership, which no
 * route of this journey reaches. What it proves that the unit specs cannot: that S-04 founds a monitor and lands it on
 * S-44 under its own tier, that S-45 says which happened — a company matched by its name folded and its administrator's
 * address, and an address invited where nothing matched, the roster saying *not registered* — that a waiting request is
 * withdrawn from the ⋯ and asked again from there (task 293), and that the limit S-16 sets is the officer's roster, *all clients* first.
 */
const RUN_PREFIX = `e2e-web-monitor-${process.pid}-${Date.now()}`;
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

test('a monitor is founded, adds a company and a company not yet registered, and limits an officer (task 245.3)', async ({
  page,
  browser,
}) => {
  // The company it follows, on the platform already: its administrator and its organization.
  const companyEmail = addressFor('company');
  await registerAndVerify(page, { email: companyEmail, given: 'Elena', family: 'Rusu' });
  const companyName = `${RUN_PREFIX} Lactate Ștefănești SRL`;
  organizations.push(await grantMembership({ email: companyEmail, organizationName: companyName }));

  // S-04 — the third type founds a monitor and exits to S-44, under its own sections.
  const monitorEmail = addressFor('monitor');
  founders.push(monitorEmail);
  await registerAndVerify(page, { email: monitorEmail, given: 'Ana', family: 'Popescu' });
  await signIn(page, { email: monitorEmail, landing: 'create-organization' });
  await page.getByRole('radio', { name: 'O organizație care își urmărește clienții' }).check();
  await page.getByLabel('Denumirea organizației').fill(`${RUN_PREFIX} Banca Verde`);
  await page.getByRole('button', { name: 'Creați organizația' }).click();
  await page.waitForURL(/\/monitor\/clients$/u);
  await expect(page.getByRole('heading', { level: 1, name: 'Clienți' })).toBeVisible();
  await expect(page.getByText('Niciun client deocamdată')).toBeVisible();
  const sections = page.getByRole('navigation', { name: 'Secțiunile organizației' });
  // Since task 250 *Progress* and *Figures* follow *Requests* (§12.5.6's task-250 row (1)).
  await expect(sections.getByRole('link')).toHaveText([
    'Clienți',
    'Cereri',
    'Progres',
    'Cifre',
    'Organizația',
    'Utilizatori și acces',
  ]);
  // Home leads here too (row (9)).
  await page.goto('/home');
  await page.waitForURL(/\/monitor\/clients$/u);

  // S-45 — the company by its name as typed loosely and its administrator's address: the request reached it.
  await page.goto('/monitor/clients/add');
  await page.getByLabel('Denumirea companiei în easyESG').fill(`${RUN_PREFIX} LACTATE  stefanesti srl`);
  await page.getByLabel('E-mailul unui administrator al companiei').fill(companyEmail);
  await page.getByRole('button', { name: 'Trimiteți cererea' }).click();
  await expect(page.getByText('Cererea a ajuns la companie')).toBeVisible();

  // A company not on the platform: the address is invited and the request waits.
  const waitingName = `${RUN_PREFIX} Moara Nouă SRL`;
  const waitingEmail = addressFor('moara');
  await page.getByLabel('Denumirea companiei în easyESG').fill(waitingName);
  await page.getByLabel('E-mailul unui administrator al companiei').fill(waitingEmail);
  await page.getByRole('button', { name: 'Trimiteți cererea' }).click();
  await expect(page.getByText('Compania a fost invitată în easyESG')).toBeVisible();

  // S-44 — both are there, pending, the second saying it is not registered and where it was invited.
  await page.getByRole('link', { name: 'Vedeți lista clienților' }).click();
  await page.waitForURL(/\/monitor\/clients$/u);
  const companyRow = page.getByRole('row').filter({ hasText: companyName });
  const waitingRow = page.getByRole('row').filter({ hasText: waitingName });
  await expect(companyRow.getByText('Se așteaptă răspunsul clientului')).toBeVisible();
  await expect(waitingRow.getByText(`Încă nu este în easyESG · invitație trimisă la ${waitingEmail}`)).toBeVisible();

  // UC-220 — the waiting request is withdrawn behind its consequence dialogue, and stays as a record.
  await waitingRow.getByRole('button', { name: `Acțiuni pentru ${waitingName}` }).click();
  await page.getByRole('menuitem', { name: 'Retrageți cererea' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Retrageți cererea', exact: true }).click();
  await expect(page.getByText(`Cererea către ${waitingName} a fost retrasă.`)).toBeVisible();
  await expect(waitingRow.getByText('Relație încheiată')).toBeVisible();

  // Task 293 — a closed entry offers the request again: S-45 with the company's name filled in and its administrator's
  // address to type, the address naming the entry and never the company.
  await waitingRow.getByRole('button', { name: `Acțiuni pentru ${waitingName}` }).click();
  await page.getByRole('menuitem', { name: 'Cereți din nou' }).click();
  await page.waitForURL(/\/monitor\/clients\/add\?again=[0-9a-f-]+$/u);
  await expect(page.getByLabel('Denumirea companiei în easyESG')).toHaveValue(waitingName);
  await expect(page.getByLabel('E-mailul unui administrator al companiei')).toHaveValue('');

  // S-16 — an officer follows every client until limited; the limit is the dialogue's, *all clients* first.
  const officerEmail = addressFor('officer');
  const officerContext = await browser.newContext();
  const officerPage = await officerContext.newPage();
  await registerAndVerify(officerPage, { email: officerEmail, given: 'Ion', family: 'Lungu' });
  const [monitorId] = await organizationIdsForAccount(monitorEmail);
  await addMember({ email: officerEmail, organizationId: monitorId, role: 'editor' });

  await page.goto('/organization/users');
  const officerRow = page.getByRole('row').filter({ hasText: 'Ion Lungu' });
  await expect(officerRow.getByRole('cell', { name: 'Toți clienții', exact: true })).toBeVisible();
  await officerRow.getByRole('button', { name: `Mai multe acțiuni pentru ${officerEmail}` }).click();
  await page.getByRole('menuitem', { name: 'Alegeți clienții…' }).click();
  const limit = page.getByRole('dialog', { name: 'Clienții urmăriți de Ion Lungu' });
  const every = limit.getByRole('checkbox', { name: 'Toți clienții' });
  await expect(every).toBeChecked();
  await every.uncheck();
  // A request waiting for its company names none, so it is not offered (row (8)).
  await expect(limit.getByRole('checkbox', { name: waitingName })).toHaveCount(0);
  await limit.getByRole('checkbox', { name: companyName }).check();
  await limit.getByRole('button', { name: 'Salvați clienții' }).click();
  await expect(page.getByText('Clienții urmăriți de Ion Lungu au fost salvați')).toBeVisible();
  await expect(officerRow.getByRole('cell', { name: companyName })).toBeVisible();

  // The officer's roster is the limit: the company alone, no *add a client*, and their own lede.
  await signIn(officerPage, { email: officerEmail, landing: 'monitor/clients' });
  await expect(officerPage.getByText('Companiile a căror raportare o urmăriți', { exact: false })).toBeVisible();
  await expect(officerPage.getByRole('row').filter({ hasText: companyName })).toHaveCount(1);
  await expect(officerPage.getByRole('row').filter({ hasText: waitingName })).toHaveCount(0);
  await expect(officerPage.getByRole('link', { name: 'Adăugați un client' })).toHaveCount(0);
  await officerContext.close();
});
