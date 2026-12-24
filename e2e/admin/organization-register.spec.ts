import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
import { settleAnimations } from '../web/support/animations';
import { cleanupOrganizations, seedMember, seedOrganization } from './support/organizations';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator, type OperatorRole } from './support/provision';
import { currentTotpCode } from './support/totp';

/**
 * A-02 in the browser (task 67.3) — the console as a Platform Administrator and a Billing Operator
 * meet it, against the built bundle and the real api.
 *
 * What only this suite can prove: that the register's view lives in the address (UX-4) — a search
 * and an open record survive a reload; that the record states the tenant-data boundary rather than
 * leaving a blank (§5.2's validation behaviour); that a Billing Operator who follows a link is told
 * who can read the register rather than shown an empty table; and that the whole surface passes axe.
 *
 * **A row opens from its last column, and its record is a dialogue** (task 170; `design_spec.md` §5.2's
 * preamble): *Vedeți*, named for the organization, and a dialogue named by it.
 */
const RUN_PREFIX = `e2e-register-${process.pid}-${Date.now()}`;
const emailFor = (label: string) => `${RUN_PREFIX}-${label}@easyesg.md`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

const randomOf = (alphabet: string, length: number) =>
  Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
const TOKEN = `rg${randomOf('abcdefghijklmnopqrstuvwxyz', 10)}`;
const ORGANIZATION = `Registru e2e ${TOKEN}`;

test.afterAll(async () => {
  await cleanupOperators(RUN_PREFIX);
  await cleanupOrganizations();
});

const provision = (email: string, role: OperatorRole) =>
  provisionOperator({ email, password: PASSWORD, totpSecret: TOTP_SECRET, role });

/** UC-68 through A-01's two steps, from wherever the page already is. */
async function signIn(page: Page, email: string) {
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuați' }).click();
  await page.getByLabel('Cod de verificare').fill(currentTotpCode(TOTP_SECRET));
  await page.getByRole('button', { name: 'Continuați în consolă' }).click();
}

/** The row's *Vedeți*, named for its organization — the name column is plain text since task 170. */
const openRecord = (page: Page, name: string) =>
  page.getByRole('button', { name: `Vedeți ${name}`, exact: true }).click();

/** The record, a dialogue named by the organization it opens. */
const recordDialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });

test('a Platform Administrator finds an organization and opens its record, which states the boundary', async ({
  page,
}) => {
  const email = emailFor('pa');
  provision(email, OPERATOR_ROLE.PLATFORM_ADMINISTRATOR);
  const idno = `7${randomOf('0123456789', 12)}`;
  await seedOrganization({ name: ORGANIZATION, idno });

  await page.goto('/sign-in');
  await signIn(page, email);
  await page.waitForURL('**/organizations');

  await expect(page.getByRole('heading', { level: 1, name: 'Organizații' })).toBeVisible();
  // The first destination in the console nav, and the current one (task 67.1's chrome, filled).
  await expect(
    page.getByRole('navigation', { name: 'Secțiunile consolei' }).getByRole('link', { name: 'Organizații' }),
  ).toHaveAttribute('aria-current', 'page');

  await page.getByLabel('Căutați după nume sau IDNO').fill(TOKEN);
  await page.getByRole('button', { name: 'Căutați', exact: true }).click();
  await page.waitForURL(/[?&]q=/u);

  await openRecord(page, ORGANIZATION);
  await page.waitForURL(/[?&]selected=/u);
  await expect(recordDialog(page, ORGANIZATION)).toContainText(ORGANIZATION);
  await expect(recordDialog(page, ORGANIZATION)).toContainText('Conținutul rapoartelor nu este afișat');
  // Task 175: the record lists the organization's entities, each with the IDNO it holds.
  const entities = recordDialog(page, ORGANIZATION).getByRole('region', { name: 'Entitățile organizației' });
  await expect(entities.getByRole('listitem')).toHaveCount(1);
  await expect(entities.getByRole('listitem')).toContainText(`IDNO ${idno}`);
  await expect(entities.getByRole('listitem')).toContainText('Activă');

  // UX-4: the search and the open record are the address, so a reload reopens both.
  await page.reload();
  await expect(recordDialog(page, ORGANIZATION)).toContainText('Conținutul rapoartelor nu este afișat');
  // Closing is a navigation too: the record leaves the address and the search stays in it.
  await recordDialog(page, ORGANIZATION).getByRole('button', { name: 'Închideți fișa', exact: true }).click();
  await expect(recordDialog(page, ORGANIZATION)).toHaveCount(0);
  await expect(page).not.toHaveURL(/[?&]selected=/u);
  await expect(page.getByLabel('Căutați după nume sau IDNO')).toHaveValue(TOKEN);
});

/**
 * Task 167 (§12.5.6's task-167 row): the record lists the organization's people, and a phone is shown one person at a
 * time — each disclosure an entry in A-08's log naming the person by their address.
 */
test('the record lists the organization’s people, and shows a phone one person at a time, logged', async ({ page }) => {
  const email = emailFor('pa-people');
  provision(email, OPERATOR_ROLE.PLATFORM_ADMINISTRATOR);
  const name = `Persoane e2e ${TOKEN}`;
  const organizationId = await seedOrganization({ name, idno: `6${randomOf('0123456789', 12)}` });
  const reachable = `${RUN_PREFIX}-maria@lina.md`;
  await seedMember({
    organizationId,
    email: reachable,
    givenName: 'Maria',
    familyName: 'Popescu',
    phone: '+37369123456',
    role: 'organization_administrator',
  });
  await seedMember({
    organizationId,
    email: `${RUN_PREFIX}-ion@lina.md`,
    givenName: 'Ion',
    familyName: 'Rusu',
    phone: null,
    role: 'editor',
  });

  await page.goto('/sign-in');
  await signIn(page, email);
  await page.waitForURL('**/organizations');
  await page.getByLabel('Căutați după nume sau IDNO').fill(name);
  await page.getByRole('button', { name: 'Căutați', exact: true }).click();
  await openRecord(page, name);

  const people = recordDialog(page, name).getByRole('region', { name: 'Persoanele organizației' });
  const maria = people.getByRole('listitem').filter({ hasText: 'Maria Popescu' });
  const ion = people.getByRole('listitem').filter({ hasText: 'Ion Rusu' });
  await expect(people.getByRole('listitem')).toHaveCount(2);
  await expect(maria).toContainText(reachable);
  await expect(maria).toContainText('Administrator al organizației');
  await expect(ion).toContainText('Editare');
  await expect(ion).toContainText('Nu a lăsat un număr de telefon.');
  await expect(ion.getByRole('button', { name: 'Arătați telefonul' })).toHaveCount(0);
  // The number is not on the page until someone asks for it.
  await expect(recordDialog(page, name)).not.toContainText('+37369123456');

  await maria.getByRole('button', { name: 'Arătați telefonul' }).click();
  await expect(maria.getByRole('link', { name: '+37369123456' })).toHaveAttribute('href', 'tel:+37369123456');

  // A-08's log names what was done and whose number it was.
  await page.goto('/accounts?view=log');
  await expect(
    page.getByRole('row').filter({ hasText: 'A văzut numărul de telefon al unei persoane' }).filter({ hasText: reachable }),
  ).toHaveCount(1);
});

/**
 * Task 67.12 (§12.5.6's task-67.12 row; FR-209): a locked member is marked so on the record, and released there with a
 * reason, which A-08's log shows under the action.
 */
test('a locked member is released from the record with a reason, and the log shows why', async ({ page }) => {
  const email = emailFor('pa-lockout');
  provision(email, OPERATOR_ROLE.PLATFORM_ADMINISTRATOR);
  const name = `Blocare e2e ${TOKEN}`;
  const organizationId = await seedOrganization({ name, idno: `6${randomOf('0123456789', 12)}` });
  const lockedAddress = `${RUN_PREFIX}-elena@lina.md`;
  await seedMember({
    organizationId,
    email: lockedAddress,
    givenName: 'Elena',
    familyName: 'Ceban',
    phone: null,
    role: 'editor',
    locked: true,
  });
  await seedMember({
    organizationId,
    email: `${RUN_PREFIX}-vlad@lina.md`,
    givenName: 'Vlad',
    familyName: 'Lungu',
    phone: null,
    role: 'viewer',
  });
  const reason = `Mesajul de resetare nu ajunge ${TOKEN}`;

  await page.goto('/sign-in');
  await signIn(page, email);
  await page.waitForURL('**/organizations');
  await page.getByLabel('Căutați după nume sau IDNO').fill(name);
  await page.getByRole('button', { name: 'Căutați', exact: true }).click();
  await openRecord(page, name);

  const people = recordDialog(page, name).getByRole('region', { name: 'Persoanele organizației' });
  const elena = people.getByRole('listitem').filter({ hasText: 'Elena Ceban' });
  const vlad = people.getByRole('listitem').filter({ hasText: 'Vlad Lungu' });
  await expect(elena).toContainText('Cont blocat după prea multe încercări greșite de autentificare.');
  await expect(vlad.getByRole('button', { name: 'Deblocați contul' })).toHaveCount(0);

  await elena.getByRole('button', { name: 'Deblocați contul' }).click();
  // No reason, no release: the field says what is missing.
  await elena.getByRole('button', { name: 'Deblocați', exact: true }).click();
  // Said once at the field, through its description, and once in the summary, as the link to it — two in all.
  const reasonMissing = 'Scrieți motivul pentru care deblocați contul, ca deblocarea să poată fi înregistrată.';
  // The description opens with the error and goes on to the help, so the field's own error is its start.
  await expect(elena.getByLabel('Motivul deblocării')).toHaveAccessibleDescription(
    /^Scrieți motivul pentru care deblocați contul, ca deblocarea să poată fi înregistrată\. /u,
  );
  await expect(elena.getByRole('link', { name: reasonMissing, exact: true })).toHaveCount(1);
  await expect(elena.getByText(reasonMissing, { exact: true })).toHaveCount(2);
  await elena.getByLabel('Motivul deblocării').fill(reason);
  await elena.getByRole('button', { name: 'Deblocați', exact: true }).click();
  await expect(elena.getByRole('status')).toHaveText(
    'Contul a fost deblocat. Persoana se poate autentifica din nou cu parola sa.',
  );
  await expect(elena).not.toContainText('Cont blocat');

  await page.goto('/accounts?view=log');
  await expect(
    page
      .getByRole('row')
      .filter({ hasText: 'A deblocat contul unei persoane' })
      .filter({ hasText: lockedAddress })
      .filter({ hasText: `Motiv: ${reason}` }),
  ).toHaveCount(1);
});

test('a Billing Operator who follows the register’s address is told who can read it', async ({ page }) => {
  const email = emailFor('bo');
  provision(email, OPERATOR_ROLE.BILLING_OPERATOR);

  await page.goto('/organizations');
  await page.waitForURL('**/sign-in?*redirect=*');
  await signIn(page, email);

  // The carried address wins over the operator's own home (A-01's exit), and the api refuses the read.
  await page.waitForURL('**/organizations');
  await expect(page.getByText('Registrul este accesibil administratorilor de platformă')).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(page.getByRole('navigation')).toHaveCount(0);
});

test('axe finds no violations on the register with a record open', async ({ page }) => {
  const email = emailFor('axe');
  provision(email, OPERATOR_ROLE.PLATFORM_ADMINISTRATOR);
  const name = `Registru axe ${TOKEN}`;
  await seedOrganization({ name, idno: `8${randomOf('0123456789', 12)}` });

  await page.goto('/sign-in');
  await signIn(page, email);
  await page.waitForURL('**/organizations');
  await page.getByLabel('Căutați după nume sau IDNO').fill(TOKEN);
  await page.getByRole('button', { name: 'Căutați', exact: true }).click();
  await openRecord(page, name);
  await expect(recordDialog(page, name)).toBeVisible();
  await page.waitForLoadState('networkidle');
  // The record's dialogue fades in, and axe measures colour as painted — so it is scanned at rest.
  await settleAnimations(page);

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations).toEqual([]);

  const landmarks = await new AxeBuilder({ page })
    .withRules(['landmark-one-main', 'landmark-unique', 'landmark-complementary-is-top-level'])
    .analyze();
  expect(landmarks.violations).toEqual([]);
});
