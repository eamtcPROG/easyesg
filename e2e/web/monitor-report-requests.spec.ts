import { expect, test, type Browser, type BrowserContext, type Page } from '../support/test';
import { untilHydrated } from './support/hydration';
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
 * And since task 248.2 the monitor's side of the reading: entered from the switcher, the named report read-only, the
 * company's file downloaded from S-11, and S-37 saying why once the company revokes.
 */
const RUN_PREFIX = `e2e-web-requests-${process.pid}-${Date.now()}`;
const addressFor = (label: string) => `${RUN_PREFIX}-${label}@example.md`;
const PASSWORD = 'Parola123!';
/** A file is made on the worker, through the renderer: `exports.spec.ts`'s bound. */
const FILE_READY_MS = 150_000;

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

test('a monitor asks for a report, the company names it, S-07 says who reads it, and the monitor reads it (tasks 247.2, 248.2)', async ({
  page,
  browser,
}) => {
  // The export the monitor downloads is made on the worker (task 248.2).
  test.setTimeout(FILE_READY_MS + 180_000);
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

  await page.goto('/organization/users/monitoring');
  const main = page.getByRole('main');
  const bank = main.getByRole('row').filter({ hasText: monitorName });
  await bank.getByRole('button', { name: `Răspundeți la cererea de la ${monitorName}` }).click();
  await page
    .getByRole('dialog', { name: `Cerere de la ${monitorName}` })
    .getByRole('button', { name: 'Acordați acces doar pentru citire' })
    .click();
  await expect(bank.getByText('Niciunul deocamdată')).toBeVisible();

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

  // Task 293 — S-47 before the company answers: the row's control is there, unavailable, its reason beside its state.
  await monitor.page.goto('/monitor/progress');
  const unanswered = monitor.page.getByRole('row').filter({ hasText: companyName });
  const notYet = unanswered.getByRole('button', { name: `Deschideți raportul pentru ${companyName}` });
  await expect(notYet).toBeDisabled();
  await expect(notYet).toHaveAccessibleDescription('Compania nu a ales încă un raport');
  await monitor.page.goto('/monitor/requests');

  // UC-227 — the request is on the company's S-16, counted in the bank's row and answered on its page, and its 2026
  // report is the one it names.
  await page.reload();
  await expect(bank.getByText('1 cerut · 0 numite')).toBeVisible();
  await bank.getByRole('link', { name: `Deschideți ${monitorName}` }).click();
  const request = page
    .getByRole('region', { name: /^Rapoartele cerute/u })
    .getByRole('listitem')
    .filter({ hasText: 'Raportul pe 2026 · Modulul de bază' });
  await expect(request.getByText('Așteaptă răspunsul dumneavoastră')).toBeVisible();
  const monitorPage = page.url();
  await request.getByRole('button', { name: /^Numiți un raport/u }).click();
  const naming = page.getByRole('dialog', { name: `Raportul pentru ${monitorName}` });
  await expect(naming.getByText('inclusiv răspunsurile încă nefinalizate', { exact: false })).toBeVisible();
  await naming.getByRole('combobox', { name: 'Raportul', exact: true }).click();
  await page.getByRole('option', { name: `${entityName} · 2026 · Modulul de bază` }).click();
  await naming.getByRole('button', { name: 'Numiți acest raport' }).click();
  await expect(request.getByText(`${entityName}, 2026 · Modulul de bază`)).toBeVisible();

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

  // Task 248.2 — the company exports the report it named, so a file exists for the monitor to download.
  await page.goto(`/reports/${reportId}/export`);
  const exportButton = page.getByRole('button', { name: 'Exportați', exact: true });
  await untilHydrated(exportButton);
  await exportButton.click();
  await page
    .getByRole('alert')
    .filter({ hasText: /^Raportul are .*nerezolvat/u })
    .getByRole('button', { name: /^Exportați cu/u })
    .click();
  await expect(page.getByRole('status').filter({ hasText: 'Fișierul este gata' })).toBeVisible({
    timeout: FILE_READY_MS,
  });

  // Task 250.1 — S-47, reached by the monitor's *Progress* section: the request in progress, its completion read from the
  // draft the worker shared once the export's validation ran, and the counts above. The copy is the worker's, so the
  // board is read again until it has caught up.
  await monitor.page
    .getByRole('navigation', { name: 'Secțiunile organizației' })
    .getByRole('link', { name: 'Progres', exact: true })
    .click();
  await monitor.page.waitForURL(/\/monitor\/progress$/u);
  await expect(monitor.page.getByRole('heading', { level: 1, name: 'Progresul portofoliului' })).toBeVisible();
  const progressRow = monitor.page.getByRole('row').filter({ hasText: companyName });
  await expect(async () => {
    await monitor.page.reload();
    await expect(progressRow.getByText('dintr-o ciornă')).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 60_000 });
  await expect(progressRow.getByText('În lucru')).toBeVisible();
  await expect(progressRow.getByRole('button', { name: `Deschideți raportul ales de ${companyName}` })).toBeVisible();
  // One tile per state, in the board's order, each naming its state above its count (task 293).
  const counts = monitor.page.getByRole('list', { name: 'Cereri după stadiu' }).getByRole('listitem');
  await expect(counts).toHaveText([/răspuns\D*0$/u, /Neînceput\D*0$/u, /În lucru\D*1$/u, /Depus\D*0$/u, /Întârziat\D*0$/u]);
  // Task 250.3 — the board's workbook, saved by the browser and said so.
  const boardFile = monitor.page.waitForEvent('download');
  await monitor.page.getByRole('button', { name: 'Exportați în Excel' }).click();
  expect((await boardFile).suggestedFilename()).toBe('easyesg-portfolio-progress.xlsx');
  await expect(monitor.page.getByText('Registrul a fost exportat')).toBeVisible();

  // Task 250.2 — S-48, from S-47's way there: the company's row of 2026, its figures a draft's, the columns offered.
  await monitor.page.getByRole('link', { name: 'Comparați cifrele pe care le partajează companiile' }).click();
  await monitor.page.waitForURL(/\/monitor\/figures$/u);
  await expect(monitor.page.getByRole('heading', { level: 1, name: 'Cifre combinate' })).toBeVisible();
  const figuresTable = monitor.page.getByRole('table', { name: 'Cifrele partajate de companii pentru 2026' });
  await expect(figuresTable.getByRole('row').filter({ hasText: companyName }).getByText('Ciornă', { exact: true })).toBeVisible();
  await monitor.page.getByRole('button', { name: 'Coloane…' }).click();
  const choosing = monitor.page.getByRole('dialog', { name: 'Alegeți coloanele' });
  // The seven defaults ticked (§12.5.6's task-250 row (5)).
  await expect(choosing.getByRole('checkbox', { checked: true })).toHaveCount(7);
  await choosing.getByRole('button', { name: 'Anulați' }).click();
  await expect(choosing).toHaveCount(0);
  const figuresFile = monitor.page.waitForEvent('download');
  await monitor.page.getByRole('button', { name: 'Exportați în Excel' }).click();
  expect((await figuresFile).suggestedFilename()).toBe('easyesg-combined-figures.xlsx');
  // Task 293 — *Totals* is the same view at an address of its own, which a reload keeps.
  const views = monitor.page.getByRole('navigation', { name: 'Cifre combinate, pe clienți sau ca totaluri' });
  await views.getByRole('link', { name: 'Totaluri' }).click();
  await monitor.page.waitForURL(/\/monitor\/figures\?view=totals$/u);
  await monitor.page.reload();
  await expect(views.getByRole('link', { name: 'Totaluri' })).toHaveAttribute('aria-current', 'page');
  await expect(figuresTable).toHaveCount(0);
  // The draft holds no figure yet, and the view says that rather than that no client matches.
  await expect(monitor.page.getByText('Încă nu e nimic de adunat')).toBeVisible();

  // FR-225 — the monitor's administrator enters the company from the switcher, which lists it through the monitor, and
  // lands on the one report the company named to it, S-06 opening it directly: no notification centre either.
  const officer = monitor.page;
  await officer.getByRole('banner').getByRole('button', { name: /^Organizația activă: / }).click();
  await officer.getByRole('menuitemradio').filter({ has: officer.getByText(companyName, { exact: true }) }).click();
  await officer.waitForURL(new RegExp(`/reports/${reportId}/[A-C][0-9]+$`, 'u'));
  await expect(officer.getByRole('button', { name: /^Notificări/u })).toHaveCount(0);

  // S-07 read-only, saying what the reading admits, with no notice of who follows it and no way to the preview.
  await officer.goto(`/reports/${reportId}/B1`);
  const reading = officer.getByRole('main');
  await expect(reading.getByText('Citiți raportul pe care compania vi l-a pus la dispoziție')).toBeVisible();
  await expect(reading.getByText('O organizație urmărește acest raport')).toHaveCount(0);
  await expect(officer.getByRole('link', { name: 'Revizuiți raportul' })).toHaveCount(0);

  // S-11 — the company's file, downloaded; no request and no filing.
  await officer.getByRole('link', { name: 'Exportați', exact: true }).click();
  await officer.waitForURL(`**/reports/${reportId}/export`);
  await expect(officer.getByRole('heading', { level: 1, name: 'Exporturile raportului' })).toBeVisible();
  await expect(officer.getByRole('button', { name: 'Exportați', exact: true })).toHaveCount(0);
  await expect(officer.getByRole('button', { name: 'Marcați ca depus' })).toHaveCount(0);
  const history = officer.getByRole('table', { name: 'Exporturile acestui raport' });
  const download = officer.waitForEvent('download');
  await history.getByRole('link', { name: /^Descărcați PDF-ul cerut la/u }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/u);

  // FR-219 behaviour 3 — the company revokes, and the officer's next page lands on S-37, signed in, told why.
  // Its page names each opening the officer made (FR-220).
  await page.goto(monitorPage);
  const openings = page.getByRole('region', { name: 'Cine v-a deschis rapoartele' });
  await expect(openings.getByRole('listitem')).toHaveCount(1);
  await expect(openings.getByRole('listitem')).toContainText(`Ana Popescu a deschis ${entityName} · 2026`);
  await main.getByRole('button', { name: 'Retrageți accesul…' }).click();
  const revocation = page.getByRole('alertdialog', { name: 'Retrageți accesul organizației?' });
  await revocation.getByRole('button', { name: 'Retrageți accesul', exact: true }).click();
  await expect(main.getByText(`Accesul pentru ${monitorName} a fost retras`)).toBeVisible();

  await officer.reload();
  await officer.waitForURL(/\/choose-organization\?refused=revoked&client=.*&via=monitor/u);
  await expect(
    officer.getByText(`${companyName} a retras accesul organizației dumneavoastră la raportul său`),
  ).toBeVisible();
  const choices = officer.getByRole('list', { name: 'Organizațiile dumneavoastră' }).getByRole('listitem');
  await expect(choices).toHaveCount(1);
  await expect(officer.getByRole('button', { name: 'Trimiteți o cerere nouă' })).toHaveCount(0);
  await monitor.context.close();
});
