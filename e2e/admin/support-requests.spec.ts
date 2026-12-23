import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '../support/test';
import { settleAnimations } from '../web/support/animations';
import {
  cleanupAccounts,
  cleanupOrganizations,
  cleanupSupportRequests,
  grantMembership,
  organizationIdsForAccount,
  recordSupportRequest,
  seedSeatHolders,
  setMembershipRole,
} from '../web/support/db';
import { afterReturningTo } from './support/access-log';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { openView } from './support/system-log';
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
 * And since task 197 the erasure (§12.5.6's task-197 row): held back while the person is an organization's only
 * administrator, then — once a colleague is promoted and the operator has the person's word — carried out and recorded
 * in one step, the account gone and the request refusing another.
 *
 * And since task 198 the export (§12.5.6's task-198 row): the file the browser saved, read as the person will read it,
 * the request recorded by its making and by its making once.
 *
 * **What it needs and does not create**: nothing — it records the requests it marks. **What it leaves**: the four
 * records of data-subject requests, which nothing may delete, under references of this run's own; the requests go with
 * their sender's prefix, the operators and the accounts with the run's.
 */
const RUN_PREFIX = `e2e-support-requests-${process.pid}-${Date.now()}`;
const SENDER = `${RUN_PREFIX}-sender@example.md`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Two members of one organization, the first of whom asks to be erased (task 197). */
const REQUESTER = `${RUN_PREFIX}-seat-1@example.md`;
const COLLEAGUE = `${RUN_PREFIX}-seat-2@example.md`;
const ORGANIZATION = `Ștearsă ${RUN_PREFIX}`;

/** The member who asks for their data (task 198). */
const EXPORTER_PREFIX = `${RUN_PREFIX}-export`;
const EXPORTER = `${EXPORTER_PREFIX}-seat-1@example.md`;
const EXPORTER_ORGANIZATION = `Exportată ${RUN_PREFIX}`;

let reference = '';
let dataReference = '';
/** The organizations the journeys founded, removed with them. */
const founded: string[] = [];

test.beforeAll(async () => {
  reference = await recordSupportRequest({ senderEmail: SENDER });
  dataReference = await recordSupportRequest({ senderEmail: SENDER });
});

test.afterAll(async () => {
  await cleanupSupportRequests(RUN_PREFIX);
  await cleanupOrganizations(founded);
  await cleanupAccounts(RUN_PREFIX);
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

/**
 * UC-68 through A-01's two steps, as an operator of the journey's own: a code signs one operator in once, so two
 * journeys sharing one and starting within its thirty seconds would refuse the second (found by task 197's, the third).
 */
async function signIn(page: Page, journey: string): Promise<string> {
  const email = `${RUN_PREFIX}-${journey}@easyesg.md`;
  provisionOperator({ email, password: PASSWORD, totpSecret: TOTP_SECRET, role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR });
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuați' }).click();
  await page.getByLabel('Cod de verificare').fill(currentTotpCode(TOTP_SECRET));
  await page.getByRole('button', { name: 'Continuați în consolă' }).click();
  await page.waitForURL('**/organizations');
  return email;
}

test('an operator marks a request answered, and finds it under that status', async ({ page }) => {
  await signIn(page, 'marks');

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
  await signIn(page, 'records');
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
  const latest = page.getByRole('row').nth(1);
  await expect(latest).toContainText(dataReference);
  const records = page.getByRole('row', { name: new RegExp(dataReference, 'u') });
  await expect(records).toHaveCount(1);
  await expect(records).toContainText('Ștergere');
  await expect(records).toContainText('Profilul contului');
  await expect(records).toContainText('Cererile către suport');
  await expectNoViolations(page);

  // A correction starts from the record, is listed first, and leaves the first one readable and replaced.
  await records.getByRole('button', { name: new RegExp(`^Corectați înregistrarea ${dataReference} din`, 'u') }).click();
  const correction = page.getByRole('dialog', { name: `Corectați înregistrarea ${dataReference}` });
  await expect(correction.getByLabel('Referința cererii de suport')).toHaveValue(dataReference);
  await correction.getByRole('group', { name: 'Ce s-a șters' }).getByLabel('Sesiunile de conectare').check();
  await correction.getByRole('button', { name: 'Înregistrați corectura' }).click();

  await expect(correction).toHaveCount(0);
  await expect(page.locator('#main-content')).toBeFocused();
  await expect(records).toHaveCount(2);
  const correcting = `Corectează înregistrarea ${dataReference} din`;
  await expect(latest).toContainText(correcting);
  await expect(records.filter({ hasText: correcting })).toContainText('Profilul contului și Sesiunile de conectare');
  const replaced = records.filter({ hasText: 'Înlocuită' });
  await expect(replaced).toHaveCount(1);
  await expect(replaced.getByRole('button')).toHaveCount(0);

  // The choice of list is the address's.
  await page.reload();
  await expect(
    page.getByRole('navigation', { name: 'Părțile paginii' }).getByRole('link', { name: 'Cereri privind datele' }),
  ).toHaveAttribute('aria-current', 'page');
  await openView(page, 'Cereri de suport');
  await expect(page).toHaveURL(/\/support-requests$/u);
  await expect(page.getByRole('row', { name: new RegExp(dataReference) })).toBeVisible();
});

test('an operator erases a requester’s account data once nothing is in the way, and the request is recorded', async ({
  page,
}) => {
  // Founded by nobody — the address holds no account yet — then given its two members.
  const organizationId = await grantMembership({ email: REQUESTER, organizationName: ORGANIZATION });
  founded.push(organizationId);
  await seedSeatHolders({ organizationId, prefix: RUN_PREFIX, count: 2 });
  await setMembershipRole({ email: REQUESTER, organizationId, role: 'organization_administrator' });
  const erasureReference = await recordSupportRequest({ senderEmail: REQUESTER });

  const operator = await signIn(page, 'erases');
  await page.goto('/support-requests');
  const openErasure = async () => {
    await page.getByRole('button', { name: `Mai multe acțiuni pentru ${erasureReference}` }).click();
    await page.getByRole('menuitem', { name: 'Ștergeți datele contului…' }).click();
  };
  const dialog = page.getByRole('dialog', { name: 'Ștergeți datele contului' });

  // The only administrator of an organization with a colleague in it: the plan is shown, the erasure is not offered.
  await openErasure();
  await expect(dialog).toContainText('Datele nu se pot șterge încă');
  await expect(dialog).toContainText(ORGANIZATION);
  await expect(dialog.getByRole('button', { name: 'Ștergeți datele…' })).toHaveCount(0);
  await expectNoViolations(page);
  // The plan is a recorded read: returning to the tab reads the list behind it again, and never the plan (task 278.1).
  expect(await afterReturningTo(page, operator)).toEqual({ recorded: 0, asked: ['/admin/support-requests'] });
  await dialog.getByRole('button', { name: 'Închideți fără ștergere' }).click();
  await expect(dialog).toHaveCount(0);

  // A colleague promoted, it is offered — and waits for the person's word, the request having been sent signed out.
  await setMembershipRole({ email: COLLEAGUE, organizationId, role: 'organization_administrator' });
  await openErasure();
  await expect(dialog.getByRole('listitem')).toContainText([
    'Profilul contului',
    'Organizațiile și rolurile',
    'Sesiunile de conectare',
    'Preferințele de notificare și articolele salvate',
    'Notificările primite',
    'Acceptarea documentelor legale și alegerile privind cookie-urile',
    'Cererile către suport',
  ]);
  await dialog.getByRole('button', { name: 'Ștergeți datele…' }).click();
  await expect(dialog).toContainText('Nu ați bifat confirmarea');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await dialog.getByLabel('Persoana a confirmat cererea, răspunzând de la adresa ei').check();
  await expectNoViolations(page);
  await dialog.getByRole('button', { name: 'Ștergeți datele…' }).click();

  const confirmation = page.getByRole('alertdialog', { name: 'Ștergeți definitiv datele persoanei?' });
  await expect(confirmation).toContainText(erasureReference);
  await expectNoViolations(page);
  expect(await organizationIdsForAccount(REQUESTER)).toEqual([organizationId]);
  await confirmation.getByRole('button', { name: 'Ștergeți definitiv' }).click();

  // Recorded in the same step, listed first, the page focused; the account is gone and its colleague is not.
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/[?&]view=data(&|$)/u);
  await expect(page.locator('#main-content')).toBeFocused();
  await expect(page.getByRole('row').nth(1)).toContainText(erasureReference);
  const record = page.getByRole('row', { name: new RegExp(erasureReference, 'u') });
  await expect(record).toContainText('Profilul contului');
  await expect(record).toContainText('Cererile către suport');
  expect(await organizationIdsForAccount(REQUESTER)).toEqual([]);
  expect(await organizationIdsForAccount(COLLEAGUE)).toEqual([organizationId]);

  // The request erases nothing again.
  await page.goto('/support-requests');
  await openErasure();
  await expect(dialog).toContainText('O ștergere este deja înregistrată');
  await expect(dialog.getByRole('button', { name: 'Ștergeți datele…' })).toHaveCount(0);
});

test('an operator exports a requester’s account data, and making the file records the request once', async ({ page }) => {
  const organizationId = await grantMembership({ email: EXPORTER, organizationName: EXPORTER_ORGANIZATION });
  founded.push(organizationId);
  await seedSeatHolders({ organizationId, prefix: EXPORTER_PREFIX, count: 1 });
  const exportReference = await recordSupportRequest({ senderEmail: EXPORTER });

  await signIn(page, 'exports');
  await page.goto('/support-requests');
  const dialog = page.getByRole('dialog', { name: 'Exportați datele contului' });
  const makeFile = async () => {
    await page.getByRole('button', { name: `Mai multe acțiuni pentru ${exportReference}` }).click();
    await page.getByRole('menuitem', { name: 'Exportați datele contului…' }).click();
    await dialog.getByLabel('Persoana a confirmat cererea, răspunzând de la adresa ei').check();
    const saving = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Descărcați fișierul' }).click();
    const file = await saving;
    await expect(dialog).toHaveCount(0);
    return file;
  };

  // Sent signed out, the request waits for the person's word; nothing is made until it is given.
  await page.getByRole('button', { name: `Mai multe acțiuni pentru ${exportReference}` }).click();
  await page.getByRole('menuitem', { name: 'Exportați datele contului…' }).click();
  await expect(dialog).toContainText('Valorile introduse aparțin organizației');
  await dialog.getByRole('button', { name: 'Descărcați fișierul' }).click();
  await expect(dialog).toContainText('Nu ați bifat confirmarea');
  await expectNoViolations(page);
  await dialog.getByRole('button', { name: 'Renunțați' }).click();
  await expect(dialog).toHaveCount(0);

  // The file the browser saved, as the person will open it: their profile and their organization, the role in words.
  const saved = await makeFile();
  expect(saved.suggestedFilename()).toBe(`easyesg-${exportReference}.json`);
  const file = JSON.parse(await readFile(await saved.path(), 'utf8')) as Record<string, unknown>;
  expect(file).toMatchObject({
    language: 'ro',
    profile: { email: EXPORTER },
    memberships: [{ organization: EXPORTER_ORGANIZATION, role: 'Editare' }],
  });

  // Recorded in the same step, listed first, the page focused.
  await expect(page).toHaveURL(/[?&]view=data(&|$)/u);
  await expect(page.locator('#main-content')).toBeFocused();
  const records = page.getByRole('row', { name: new RegExp(exportReference) });
  await expect(records).toHaveCount(1);
  await expect(records).toContainText('Portabilitate');
  await expect(records).toContainText('Profilul contului');
  await expectNoViolations(page);

  // A file lost is made again, and the request is still recorded once.
  await page.goto('/support-requests');
  await makeFile();
  await expect(page.getByRole('heading', { level: 1, name: 'Cereri privind datele personale' })).toBeVisible();
  await expect(records).toHaveCount(1);
});
