import { expect, test, type Page } from '../support/test';
import {
  cleanupAccounts,
  cleanupOrganizations,
  organizationIdsForAccount,
  verificationTokenFor,
} from './support/db';
import { accountTrigger } from './support/session';

/**
 * S-04 in a real browser (UC-49, FR-13, D-1; task 30.2).
 *
 * **The one suite here where nothing is seeded.** Every other authenticated journey calls
 * `grantMembership` because no route founded an organization from the UI; this is that route. So
 * the cleanup runs the other way round — `organizationIdsForAccount` asks the database what the
 * journey created, through the same policy the product reads before a tenant exists.
 *
 * What it proves that a unit test cannot: that §4.3's *none* arm actually reaches this screen, that
 * the write grants the founding membership and points the session at it (task 29.1's third write in
 * the founding transaction), and that the global tier above the screen names the new organization
 * on the very next render — which is `router.refresh()` doing its job, and which would fail
 * silently as "the band is still empty" without it.
 */
const RUN_PREFIX = `e2e-web-found-${process.pid}-${Date.now()}`;
const addressFor = (label: string) => `${RUN_PREFIX}-${label}@example.md`;
const PASSWORD = 'Parola123!';

const founders: string[] = [];

test.afterAll(async () => {
  for (const email of founders) {
    await cleanupOrganizations(await organizationIdsForAccount(email));
  }
  await cleanupAccounts(RUN_PREFIX);
});

/** A verified account belonging to nothing — §4.3's *none* arm, which is S-04's entry point. */
async function arriveAtCreateOrganization(page: Page, label: string): Promise<string> {
  const email = addressFor(label);
  founders.push(email);

  await page.goto('/register');
  await page.getByLabel('Prenume').fill('Ana');
  await page.getByLabel('Nume de familie').fill('Popescu');
  await page.getByLabel('E-mail de serviciu').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox', { name: /Am citit și accept/ }).check();
  await page.getByRole('button', { name: 'Creați contul' }).click();
  await page.waitForURL('**/verify');
  await page.goto(`/verify?token=${await verificationTokenFor(email)}`);
  await page.getByRole('button', { name: 'Confirmați adresa' }).click();
  await expect(page.getByText('Adresa este confirmată')).toBeVisible();

  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/create-organization');
  return email;
}

test('a member of nothing founds an organization and lands in it (UC-49, D-1)', async ({ page }) => {
  const email = await arriveAtCreateOrganization(page, 'happy');
  const name = `${RUN_PREFIX} Brutăria`;

  // The band above the form carries no organization yet — S-04's own artboard state, and the
  // reason the screen exists. An exact count, because the name is about to appear exactly once.
  await expect(accountTrigger(page, { email })).toBeVisible();

  // Preselected, because the vocabulary holds one entry: the field states the country without
  // asking anyone to choose from a list of one.
  await expect(page.getByLabel('Țara', { exact: true })).toHaveText(/Republica Moldova/);

  // Task 177: the screen says what the act creates — the team's account, and its first company.
  await expect(page.getByText('o creăm odată cu ea pe prima', { exact: false })).toBeVisible();
  // Task 116.5: a company is the choice already made, so a founder who reports for itself presses nothing new.
  await expect(page.getByRole('radio', { name: 'Compania mea' })).toBeChecked();
  await page.getByLabel('Denumirea companiei').fill(name);
  await page.getByLabel(/E-mail pentru mesajele easyESG/).fill(`contact-${RUN_PREFIX}@example.md`);
  await page.getByRole('button', { name: 'Creați organizația' }).click();

  // §5's exit. The founding transaction pointed the session here, so `/home` resolves it without
  // this screen naming it in a query string (AD-2, UX-2).
  await page.waitForURL('**/home');

  // D-1 and FR-13, from the outside: the founder is its administrator, so the OA-only screen
  // renders for them — and the global tier names the organization they just created, which is
  // the assertion the action's layout revalidation exists to make true.
  //
  // **Scoped to the banner since task 30.5.** S-05 now names the same organization three times —
  // the band, its own heading and the membership list — and all three are correct, so an unscoped
  // locator is ambiguous by design rather than by accident. `invitation.spec.ts` made the same
  // move for the same reason on S-03.
  await expect(page.getByRole('banner').getByText(name)).toBeVisible();
  await page.goto('/organization/users');
  await expect(page.getByRole('heading', { name: 'Utilizatori și acces', level: 1 })).toBeVisible();

  // And the first company is there, named after it, as the screen said it would be (UC-49 as amended).
  await page.goto('/entities');
  await expect(page.getByRole('link', { name: `Deschideți entitatea ${name}`, exact: true })).toBeVisible();
});

test('a missing legal name is refused inline and in the summary (UX-111)', async ({ page }) => {
  await arriveAtCreateOrganization(page, 'invalid');

  await page.getByRole('button', { name: 'Creați organizația' }).click();

  // Both halves, because they are two obligations: the inline message at the point of entry
  // (UX-20) and the form-level summary that links to it (UX-111). Exactly one of each.
  await expect(page.getByText('Scrieți denumirea companiei, altfel organizația nu poate fi creată.')).toHaveCount(2);
  await expect(page).toHaveURL(/create-organization/);
});

test('the screen is live in all three locales', async ({ page }) => {
  await arriveAtCreateOrganization(page, 'locales');

  await expect(page.getByRole('heading', { name: 'Configurați-vă organizația', level: 1 })).toBeVisible();

  await page.goto('/en/create-organization');
  await expect(page.getByRole('heading', { name: 'Set up your organisation', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Country', { exact: true })).toHaveText(/Republic of Moldova/);

  await page.goto('/ru/create-organization');
  await expect(page.getByRole('heading', { name: 'Настройте свою организацию', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Страна', { exact: true })).toHaveText(/Республика Молдова/);
});

/**
 * §4.2's band while no organization is open (task 287): help and the account, and no menu, since every section it would
 * list leads nowhere yet.
 *
 * **Measured in all three languages, because only the words decide whether they fit**, and below 320px, where they do not
 * and help moves into the menu the initials open. The document's own height is held at the same time: the form is taller
 * than any phone, and a hidden part escaping its scroller let the page scroll into blank space beneath the frame.
 */
const NO_ORGANIZATION = [
  { path: '/ro/create-organization', help: 'Centrul de ajutor' },
  { path: '/en/create-organization', help: 'Help centre' },
  { path: '/ru/create-organization', help: 'Центр помощи' },
  // The help centre marks the same words as the current page, and the mark must fit too.
  { path: '/ro/help', help: 'Centrul de ajutor' },
  { path: '/en/help', help: 'Help centre' },
  { path: '/ru/help', help: 'Центр помощи' },
];

test('on a phone the band holds help and the account, in every language (§4.2)', async ({ page }) => {
  await arriveAtCreateOrganization(page, 'phone');
  const band = page.getByRole('banner');

  for (const { path, help } of NO_ORGANIZATION) {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path);

      // The account's initials, and no menu button beside them.
      await expect(band.getByRole('button')).toHaveCount(1);
      await expect(band.getByRole('button')).toHaveText(/^AP/);

      const boxes = await Promise.all(
        [band.getByRole('link').first(), band.getByRole('link', { name: help }), band.getByRole('button')].map((part) =>
          part.boundingBox(),
        ),
      );
      const [brand, link, account] = boxes.map((box) => box ?? { x: 0, y: 0, width: 0, height: 0 });
      expect(link.width, `${path} at ${width}`).toBeGreaterThan(0);
      expect(link.x - (brand.x + brand.width), `${path} at ${width}`).toBeGreaterThanOrEqual(12);
      expect(account.x - (link.x + link.width), `${path} at ${width}`).toBeGreaterThanOrEqual(12);

      expect(
        await page.evaluate(() => {
          const root = document.documentElement;
          return { across: root.scrollWidth - root.clientWidth, down: root.scrollHeight - root.clientHeight };
        }),
      ).toEqual({ across: 0, down: 0 });
    }

    // Narrower than the words: the bar keeps the wordmark and the initials, and the menu offers help.
    await page.setViewportSize({ width: 300, height: 844 });
    await expect(band.getByRole('link', { name: help })).toBeHidden();
    await band.getByRole('button').click();
    await expect(page.getByRole('menuitem', { name: help })).toBeVisible();
    await page.keyboard.press('Escape');
  }
});

/**
 * An advisory firm founded from S-04 (task 116.5; FR-190, 182/8) and what it lands on: S-40, its roster, as its
 * *Clients* entry and Home since task 118.1 (S-41 until then, §12.5.6's task-116 row (8)) — never S-05, which a firm
 * holding no report has nothing to show on — S-41 a step from it and back, and S-16 with the *Clients* column (116.6),
 * its founder entering every client. A request to an address that names
 * nothing answers as one that does (182/145), which is the one outcome a browser can see without a second tenant.
 */
test('an advisory firm is founded, lands on its roster, and asks a client in three locales (116.5, 116.7, 118.1)', async ({
  page,
}) => {
  await arriveAtCreateOrganization(page, 'firm');
  const name = `${RUN_PREFIX} Consultanță`;

  await page.getByRole('radio', { name: 'O firmă de consultanță' }).check();
  // The field asks for the firm's name, and the reassurance says no company is created with it.
  await page.getByLabel('Denumirea firmei').fill(name);
  await expect(page.getByText('cereți acces fiecărui client', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Creați organizația' }).click();

  await page.waitForURL(/\/clients$/);
  await expect(page.getByRole('heading', { name: 'Clienți', level: 1 })).toBeVisible();
  // The first-use empty state, which leads to S-41 as the toolbar does.
  const firstUse = page.getByRole('status').filter({ hasText: 'Niciun client deocamdată' });
  await expect(firstUse).toBeVisible();
  await expect(page.getByRole('banner').getByText(name)).toBeVisible();
  // The band leads with *Clients* and offers no reports.
  const sections = page.getByRole('navigation', { name: 'Secțiunile organizației' });
  await expect(sections.getByRole('link', { name: 'Clienți', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(sections.getByRole('link', { name: 'Rapoarte' })).toHaveCount(0);

  await firstUse.getByRole('link', { name: 'Cereți acces' }).click();
  await page.waitForURL('**/clients/request');
  await expect(page.getByRole('heading', { name: 'Cereți acces unui client', level: 1 })).toBeVisible();

  await page.getByLabel('E-mailul administratorului clientului').fill(`${RUN_PREFIX}-nobody@example.md`);
  await page.getByRole('button', { name: 'Trimiteți cererea' }).click();
  await expect(page.getByText('Cererea a fost trimisă')).toBeVisible();
  await expect(page.getByLabel('E-mailul administratorului clientului')).toHaveValue('');
  // The success leads back to the roster (118.1).
  await page.getByRole('link', { name: 'Vedeți lista clienților' }).click();
  await page.waitForURL(/\/clients$/);
  await expect(page.getByRole('heading', { name: 'Clienți', level: 1 })).toBeVisible();

  // S-05 is not a firm's: its address leads to the roster.
  await page.goto('/home');
  await page.waitForURL(/\/clients$/);

  // S-16: the founder enters every client, and no reminder is offered to a firm.
  await page.goto('/organization/users');
  await expect(page.getByRole('columnheader', { name: 'Clienți' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Toți clienții activi' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Trimiteți un memento' })).toHaveCount(0);

  await page.goto('/en/clients/request');
  await expect(page.getByRole('heading', { name: 'Ask a client for access', level: 1 })).toBeVisible();
  await page.goto('/ru/clients/request');
  await expect(page.getByRole('heading', { name: 'Запросить доступ у клиента', level: 1 })).toBeVisible();
});
