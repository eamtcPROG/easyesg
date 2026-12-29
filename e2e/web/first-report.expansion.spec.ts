import { expect, test, type Page } from '../support/test';
import {
  cleanupAccounts,
  cleanupOrganizations,
  grantMembership,
  seedReport,
  verificationTokenFor,
} from './support/db';
import { exactlyPadded } from './support/expansion';
import { untilHydrated } from './support/hydration';
import { confirmFromAnotherDevice } from './support/session';

/**
 * S-39 at +40% (UX-94; task 312), on data as long as it comes: two companies named as the register names them, a year
 * whose card carries its reason, and the dates open in their fields beside the due date.
 *
 * The year cards are the narrowest thing on the page, so they are what a longer word would push sideways first — and a
 * phone's two columns are where.
 */
const RUN_PREFIX = `e2e-web-first-report-x-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';
const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

async function signedIn(page: Page, label: string): Promise<string> {
  const email = `${RUN_PREFIX}-${label}@example.md`;
  await page.goto('/register');
  await page.getByLabel('Prenume').fill('Ana');
  await page.getByLabel('Nume de familie').fill('Rusu');
  await page.getByLabel('E-mail de serviciu').fill(email);
  await page.getByLabel(exactlyPadded('Parolă')).fill(PASSWORD);
  await page.getByRole('checkbox', { name: /Am citit și accept/ }).check();
  await page.getByRole('button', { name: 'Creați contul' }).click();
  await page.waitForURL('**/verify');
  await confirmFromAnotherDevice(page, await verificationTokenFor(email));
  const organizationId = await grantMembership({ email, organizationName: `${RUN_PREFIX}-${label}` });
  organizations.push(organizationId);
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel(exactlyPadded('Parolă')).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/home');
  return organizationId;
}

const FRAMES = [
  { width: 1440, height: 900 },
  { width: 834, height: 1112 },
  { width: 390, height: 844 },
  { width: 320, height: 640 },
];

test('S-39 tolerates +40% and the longest names at every width', async ({ page }) => {
  const organizationId = await signedIn(page, 'new');
  const NAME = 'Întreprinderea cu Capital Străin „Lina Logistică și Depozitare Nord” Societate cu Răspundere Limitată';
  await seedReport({ organizationId, name: `${NAME} ${RUN_PREFIX}`, fiscalYear: 2025 });
  await seedReport({ organizationId, name: `Fabrica-de-Mezeluri-și-Conserve-Întreprindere-Individuală ${RUN_PREFIX}` });

  await page.goto('/reports/new');
  const company = page.getByRole('radio', { name: new RegExp(`^${NAME}`, 'u') });
  await untilHydrated(company);
  await company.check();
  // What the company's record lacks, in the order the page asks it (task 314).
  const idno = page.getByLabel(exactlyPadded('IDNO'));
  await idno.fill('1003600158023');
  await page.getByRole('radio', { name: '2026', exact: true }).check();
  await page.getByRole('button', { name: exactlyPadded('Modificați perioada') }).click();
  // An error under the narrowest pair of fields as well.
  await page.getByLabel(exactlyPadded('Ultima zi a perioadei')).fill('2025-01-01');
  // The press names the mistyped IDNO, the longest of the errors here, under a field half the card wide.
  await page.getByRole('button', { name: exactlyPadded('Creați raportul') }).click();
  await expect(idno).toHaveAttribute('aria-invalid', 'true');

  for (const frame of FRAMES) {
    await page.setViewportSize(frame);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `at ${String(frame.width)}`).toBeLessThanOrEqual(0);
    // No card's words leave it: the scroll container hides what the document's own width would not show.
    const spilled = await page.locator('main label').evaluateAll(
      (labels) => labels.filter((label) => label.scrollWidth > label.clientWidth + 1).map((label) => label.textContent),
    );
    expect(spilled, `at ${String(frame.width)}`).toEqual([]);
  }
});
