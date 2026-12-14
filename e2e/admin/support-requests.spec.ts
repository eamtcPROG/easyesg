import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
import { settleAnimations } from '../web/support/animations';
import { cleanupSupportRequests, recordSupportRequest } from '../web/support/db';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { currentTotpCode } from './support/totp';

/**
 * A-22 against the built console and the real api (task 239; `architecture.md` §12.5.6's task-239 row (5)). What only this
 * suite can prove: the destination is reached from the console's navigation; a request recorded is listed with its
 * reference, first line and status; marking it moves its status at once; the status filter is held in the address; and
 * nothing on it fails the accessibility scan. The api suite proves the marks' rules, the refusals and the median; this
 * proves the screen presents and drives them.
 *
 * And since task 196 the second list (§12.5.6's task-196 row): a data-subject request recorded from the row of the
 * request that brought it, listed first under its reference, then corrected — the first record marked replaced — with
 * the form and the list both scanned.
 *
 * **What it needs and does not create**: nothing — it records the requests it marks. **What it leaves**: the two records
 * of a data-subject request, which nothing may delete, under a reference of this run's own; the requests go with their
 * sender's prefix, the operator with the run's.
 */
const RUN_PREFIX = `e2e-support-requests-${process.pid}-${Date.now()}`;
const OPERATOR = `${RUN_PREFIX}-pa@easyesg.md`;
const SENDER = `${RUN_PREFIX}-sender@example.md`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

let reference = '';
let dataReference = '';

test.beforeAll(async () => {
  reference = await recordSupportRequest({ senderEmail: SENDER });
  dataReference = await recordSupportRequest({ senderEmail: SENDER });
  provisionOperator({ email: OPERATOR, password: PASSWORD, totpSecret: TOTP_SECRET, role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR });
});

test.afterAll(async () => {
  await cleanupSupportRequests(RUN_PREFIX);
  await cleanupOperators(RUN_PREFIX);
});

async function expectNoViolations(page: Page): Promise<void> {
  await settleAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);
}

/** The last day a request can have been carried out, as a date field takes one — Chișinău's, where the api judges it. */
function todayInChisinau(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Chisinau' }).format(new Date());
}

/** UC-68 through A-01's two steps. */
async function signIn(page: Page): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(OPERATOR);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuați' }).click();
  await page.getByLabel('Cod de verificare').fill(currentTotpCode(TOTP_SECRET));
  await page.getByRole('button', { name: 'Continuați în consolă' }).click();
  await page.waitForURL('**/organizations');
}

test('an operator marks a request answered, and finds it under that status', async ({ page }) => {
  await signIn(page);

  await page.getByRole('link', { name: 'Cereri de suport' }).click();
  await page.waitForURL('**/support-requests');
  await expect(page.getByRole('heading', { level: 1, name: 'Cereri de suport' })).toBeVisible();

  const row = page.getByRole('row', { name: new RegExp(reference) });
  await expect(row).toContainText('O cerere pentru acces de suport.');
  await expect(row).toContainText('La suport');

  await expectNoViolations(page);

  // The mark moves the row at once, and offers the way back.
  await row.getByRole('button', { name: `Marcați cererea ${reference} ca având răspuns` }).click();
  await expect(row.getByRole('button', { name: `Redeschideți cererea ${reference}` })).toBeVisible();
  await expect(row).toContainText('Cu răspuns');

  // The filter is the address's, and the answered request is under it.
  const filter = page.getByRole('radiogroup', { name: 'Arătați cererile după stare' });
  await filter.getByRole('radio', { name: 'Cu răspuns' }).check();
  await expect(page).toHaveURL(/[?&]status=answered(&|$)/u);
  await expect(page.getByRole('row', { name: new RegExp(reference) })).toBeVisible();
  await filter.getByRole('radio', { name: 'La suport' }).check();
  await expect(page).toHaveURL(/[?&]status=open(&|$)/u);
  await expect(page.getByRole('row', { name: new RegExp(reference) })).toHaveCount(0);
});

test('an operator records a data-subject request from its row, then corrects the record', async ({ page }) => {
  await signIn(page);
  await page.goto('/support-requests');

  // From the request's own ⋯, its reference carried in.
  await page.getByRole('button', { name: `Mai multe acțiuni pentru ${dataReference}` }).click();
  await page.getByRole('menuitem', { name: 'Înregistrați cererea privind datele…' }).click();
  const form = page.getByRole('dialog', { name: 'Înregistrați o cerere privind datele personale' });
  await expect(form).toContainText(dataReference);

  await form.getByRole('combobox', { name: 'Ce s-a cerut' }).click();
  await page.getByRole('option', { name: 'Ștergere' }).click();
  await form.getByLabel('Ziua în care a fost îndeplinită').fill(todayInChisinau());
  await form.getByRole('group', { name: 'Ce s-a șters' }).getByLabel('Profilul contului').check();
  const kept = form.getByRole('group', { name: 'Ce s-a păstrat' });
  await expect(kept.getByLabel('Profilul contului')).toHaveCount(0);
  await expectNoViolations(page);

  // An erasure says what was kept; left empty, the form refuses and the summary leads to the set.
  await form.getByRole('button', { name: 'Înregistrați', exact: true }).click();
  await form.getByRole('link', { name: /^Nu ați ales ce s-a păstrat/u }).click();
  await expect(kept.getByLabel('Organizațiile și rolurile')).toBeFocused();
  await kept.getByLabel('Cererile către suport').check();
  await form.getByRole('button', { name: 'Înregistrați', exact: true }).click();

  // The form closes on the list that holds the record, the last recorded first, focus on the page.
  await expect(form).toHaveCount(0);
  await expect(page).toHaveURL(/[?&]view=data(&|$)/u);
  await expect(page.getByRole('heading', { level: 1, name: 'Cereri privind datele personale' })).toBeVisible();
  const first = page.getByRole('row').nth(1);
  await expect(first).toContainText(dataReference);
  await expect(first).toContainText('Ștergere');
  await expect(first).toContainText('Profilul contului');
  await expect(first).toContainText('Cererile către suport');
  await expectNoViolations(page);

  // A correction starts from the record, is listed first, and leaves the first one readable and replaced.
  await first.getByRole('button', { name: new RegExp(`^Corectați înregistrarea ${dataReference} din`, 'u') }).click();
  const correction = page.getByRole('dialog', { name: `Corectați înregistrarea ${dataReference}` });
  await expect(correction.getByLabel('Referința cererii de suport')).toHaveValue(dataReference);
  await correction.getByRole('group', { name: 'Ce s-a șters' }).getByLabel('Sesiunile de conectare').check();
  await correction.getByRole('button', { name: 'Înregistrați corectura' }).click();

  await expect(correction).toHaveCount(0);
  await expect(page.locator('#main-content')).toBeFocused();
  const standing = page.getByRole('row').nth(1);
  const replaced = page.getByRole('row').nth(2);
  await expect(standing).toContainText('Profilul contului și Sesiunile de conectare');
  await expect(standing).toContainText(`Corectează înregistrarea ${dataReference} din`);
  await expect(replaced).toContainText(dataReference);
  await expect(replaced).toContainText('Înlocuită');
  await expect(replaced.getByRole('button')).toHaveCount(0);

  // The choice of list is the address's.
  await page.reload();
  const lists = page.getByRole('radiogroup', { name: 'Alegeți lista' });
  await expect(lists.getByRole('radio', { name: 'Cereri privind datele' })).toBeChecked();
  await lists.getByRole('radio', { name: 'Cereri de suport' }).check();
  await expect(page).toHaveURL(/\/support-requests$/u);
  await expect(page.getByRole('row', { name: new RegExp(dataReference) })).toBeVisible();
});
