import { expect, test, type Page } from '../support/test';
import {
  cleanupAccounts,
  cleanupNotifications,
  cleanupOrganizations,
  grantMembership,
  organizationIdsForAccount,
  seedReport,
  verificationTokenFor,
} from './support/db';

/**
 * S-16's *Advisor access* and S-41's access code in a real browser (task 119; FR-192, FR-195 … FR-198).
 *
 * **Two tenants, two browser contexts, and every write through the shipped routes**: the company generates a code on
 * S-16, the firm presents it on S-41, and the company answers, changes and revokes the grant on S-16's *Advisors* view and the firm's page there (task 289). What is seeded is
 * only what no route reaches in a journey about access — the company itself, its administrator and one entity with a
 * report. The firm is founded from S-04, as a firm is.
 *
 * What it proves that the unit specs cannot: that the code the dialogue shows once is the code the api spends, that a
 * request by code lands on the issuing company's S-16 naming the person who sent it, that a grant's people able to
 * enter are read from inside the firm, and that the revocation takes the firm off the list — and, since task 267,
 * that the firm's person inside the client at that moment lands on S-37 at their next page, signed in, told why and
 * which client, a browser's request in between spending nothing, and is offered the request again (FR-197 AC-2, AC-3).
 */
const RUN_PREFIX = `e2e-web-advisor-${process.pid}-${Date.now()}`;
const addressFor = (label: string) => `${RUN_PREFIX}-${label}@example.md`;
const PASSWORD = 'Parola123!';

const organizations: string[] = [];
const founders: string[] = [];

test.afterAll(async () => {
  for (const email of founders) organizations.push(...(await organizationIdsForAccount(email)));
  await cleanupNotifications(organizations);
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

const advisorTable = (page: Page) => page.getByRole('table', { name: 'Firmele de consultanță și cererile lor' });

test('a company gives a firm a code, then grants, changes and revokes its access (tasks 119, 267)', async ({ page, browser }) => {
  // The company: its administrator, one entity with a report.
  const companyEmail = addressFor('company');
  await registerAndVerify(page, { email: companyEmail, given: 'Ana', family: 'Popescu' });
  const companyName = `${RUN_PREFIX} Brutăria`;
  const companyId = await grantMembership({ email: companyEmail, organizationName: companyName });
  organizations.push(companyId);
  const entityName = `${RUN_PREFIX} Brutăria Nord`;
  await seedReport({ organizationId: companyId, name: entityName });
  await signIn(page, { email: companyEmail, landing: 'home' });

  // 119.5 — the first-use state's one action opens the dialogue, which generates nothing until asked.
  await page.goto('/organization/users/advisors');
  const main = page.getByRole('main');
  await expect(main.getByText('Nicio firmă de consultanță nu a cerut acces')).toBeVisible();
  await main.getByRole('button', { name: 'Generați un cod de acces' }).click();
  const codeDialog = page.getByRole('dialog', { name: 'Cod de acces pentru o firmă' });
  await codeDialog.getByRole('button', { name: 'Generați codul' }).click();
  const code = (await codeDialog.locator('output').innerText()).trim();
  expect(code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/u);
  await codeDialog.getByRole('button', { name: 'Gata' }).click();
  await expect(codeDialog).toHaveCount(0);

  // The firm, in a browser of its own: founded from S-04, it asks by the code — typed lower-case, as a person might.
  const firmContext = await browser.newContext();
  const firmPage = await firmContext.newPage();
  const firmEmail = addressFor('firm');
  founders.push(firmEmail);
  const firmName = `${RUN_PREFIX} Consultanță`;
  await registerAndVerify(firmPage, { email: firmEmail, given: 'Mara', family: 'Ciobanu' });
  await signIn(firmPage, { email: firmEmail, landing: 'create-organization' });
  await firmPage.getByRole('radio', { name: 'O firmă de consultanță' }).check();
  await firmPage.getByLabel('Denumirea firmei').fill(firmName);
  await firmPage.getByRole('button', { name: 'Creați organizația' }).click();
  await firmPage.waitForURL(/\/clients$/);
  await firmPage.goto('/clients/request');
  await firmPage.getByRole('radio', { name: 'Un cod de acces' }).check();
  await expect(firmPage.getByLabel('E-mailul administratorului clientului')).toHaveCount(0);
  await firmPage.getByLabel('Codul de acces al clientului').fill(code.toLowerCase());
  await firmPage.getByRole('button', { name: 'Trimiteți cererea' }).click();
  await expect(firmPage.getByText('Dacă codul este valabil', { exact: false })).toBeVisible();

  // 119.1 — the request is on the company's S-16, naming who asked; the picker starts empty. *People* counts it above
  // its list and on the tab, and the notice's link opens the answer over the view it belongs to (task 289).
  await page.goto('/organization/users');
  await expect(main.getByRole('heading', { name: 'O cerere așteaptă răspunsul dumneavoastră' })).toBeVisible();
  await main.getByRole('link', { name: `${firmName} cere să lucreze la rapoartele dumneavoastră` }).click();
  await page.waitForURL(/\/organization\/users\/advisors\?panel=review&relationship=/u);
  await page.getByRole('dialog', { name: `Cererea firmei ${firmName}` }).getByRole('button', { name: 'Anulați' }).click();
  const entry = advisorTable(page).getByRole('row').filter({ hasText: firmName });
  await expect(entry.getByText('Așteaptă răspunsul dumneavoastră')).toBeVisible();
  await expect(entry.getByText('Cerut de Mara Ciobanu', { exact: false })).toBeVisible();
  await entry.getByRole('button', { name: `Răspundeți la cererea de la ${firmName}` }).click();
  const review = page.getByRole('dialog', { name: `Cererea firmei ${firmName}` });
  const entityChoice = review.getByRole('checkbox', { name: entityName });
  await expect(entityChoice).not.toBeChecked();
  await entityChoice.check();
  await review.getByRole('button', { name: 'Acordați accesul' }).click();
  await expect(main.getByText(`${firmName} are acces`)).toBeVisible();

  // 119.2 — the row names what the grant opens and that it has no end; the firm's page, the people able to enter today.
  await expect(entry.getByText('Acces acordat')).toBeVisible();
  await expect(entry.getByRole('cell').filter({ hasText: entityName })).toBeVisible();
  await expect(entry.getByText('Fără dată de încheiere')).toBeVisible();
  await entry.getByRole('link', { name: `Deschideți ${firmName}` }).click();
  await page.waitForURL(/\/organization\/users\/advisors\/[0-9a-f-]+$/u);
  await expect(page.getByRole('heading', { level: 1, name: firmName })).toBeVisible();
  const opens = page.getByRole('region', { name: 'Ce poate deschide' });
  await expect(opens.getByRole('listitem').filter({ hasText: entityName })).toBeVisible();
  const enterers = page.getByRole('region', { name: 'Cine poate intra acum' });
  await expect(enterers.getByRole('listitem').filter({ hasText: 'Mara Ciobanu' })).toBeVisible();

  // 267 — the firm's administrator enters the client from the roster, and is working in it when the grant changes.
  await firmPage.goto('/clients');
  await firmPage.getByRole('button', { name: `Intrați în ${companyName}` }).click();
  await firmPage.waitForURL('**/home');

  // 119.4 — the change starts from the grant in force.
  await main.getByRole('button', { name: 'Modificați accesul…' }).click();
  const change = page.getByRole('dialog', { name: `Modificați accesul firmei ${firmName}` });
  await expect(change.getByRole('checkbox', { name: entityName })).toBeChecked();
  await change.getByRole('checkbox', { name: entityName }).uncheck();
  await change.getByRole('button', { name: 'Salvați modificarea' }).click();
  await expect(main.getByText(`Accesul firmei ${firmName} a fost modificat`)).toBeVisible();
  await expect(opens.getByText('Nicio entitate')).toBeVisible();

  // 119.3 — the revocation says what follows; the page answers that no access runs there, and the list drops the firm.
  await main.getByRole('button', { name: 'Retrageți accesul…' }).click();
  await page.getByRole('button', { name: 'Retrageți accesul', exact: true }).click();
  await expect(main.getByText(`Accesul firmei ${firmName} a fost retras`)).toBeVisible();
  await expect(main.getByText('La această adresă nu există un acces în curs')).toBeVisible();
  await main.getByRole('link', { name: 'Vedeți firmele de consultanță' }).click();
  await page.waitForURL(/\/organization\/users\/advisors$/u);
  await expect(main.getByText('Nicio firmă de consultanță nu a cerut acces')).toBeVisible();

  // 267 row (5) — a browser's own request meets the refusal first, through the pass-through, as the band's poll would;
  // it spends nothing, so the page that follows still says why.
  const polled = await firmPage.evaluate(async () => (await fetch('/api/v1/notifications/unread-count')).status);
  expect(polled).toBe(403);

  // 267 — the firm's next page lands on S-37, signed in, with the reason naming the client; the firm is the one
  // organization left to choose.
  await firmPage.reload();
  await firmPage.waitForURL(/\/choose-organization\?refused=revoked&client=/u);
  await expect(firmPage.getByText(`Accesul firmei dumneavoastră la ${companyName} a fost retras`)).toBeVisible();
  await expect(firmPage.getByText('nu mai puteți lucra în contul ei', { exact: false })).toBeVisible();
  // The callout holds its own action: the sentence before *Send a new request* wraps inside the box. Sized to its
  // content as an action holding a button is, it ran out past the box's edge on one line at every width.
  const refusal = firmPage.getByRole('alert').filter({ hasText: companyName });
  const box = await refusal.boundingBox();
  const sentence = await refusal.getByText('trimiteți clientului o cerere nouă', { exact: false }).boundingBox();
  expect(box && sentence && sentence.x + sentence.width).toBeLessThanOrEqual((box?.x ?? 0) + (box?.width ?? 0));
  const choices = firmPage.getByRole('list', { name: 'Organizațiile dumneavoastră' }).getByRole('listitem');
  await expect(choices).toHaveCount(1);

  // 267 row (6) — the firm's administrator is offered the request itself, which chooses the firm and opens S-41.
  await firmPage.getByRole('button', { name: 'Trimiteți o cerere nouă' }).click();
  await firmPage.waitForURL(/\/clients\/request$/u);
  await expect(firmPage.getByRole('radio', { name: 'Un cod de acces' })).toBeVisible();

  // Task 293 — the roster keeps the ended engagement as a record, whose one control asks the same client again.
  await firmPage.goto('/clients');
  const ended = firmPage.getByRole('row').filter({ hasText: companyName });
  await expect(ended.getByText('Acces retras')).toBeVisible();
  await expect(ended.getByRole('button')).toHaveCount(0);
  await ended.getByRole('link', { name: `Cereți din nou acces clientului ${companyName}` }).click();
  await firmPage.waitForURL(/\/clients\/request$/u);
  await firmContext.close();
});
