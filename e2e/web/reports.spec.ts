import { expect, test, type Page } from '../support/test';
import {
  cleanupAccounts,
  cleanupOrganizations,
  grantMembership,
  seedOpenPeriod,
  seedPriorPeriod,
  seedReport,
  verificationTokenFor,
} from './support/db';
import { untilCookieBanner } from './support/cookie-banner';
import { untilHydrated } from './support/hydration';

/**
 * S-06 and its creation flow in a real browser (UC-17, UC-18; FR-25, FR-26 — tasks 32.2.2, 32.3).
 *
 * **What only a browser can prove here is that the Index's exit actually arrives.** Task 32.2.2 was
 * `BLOCKED` for one reason: §4.4 has no report record screen, so a row's only destination is the
 * wizard, and pointing the busiest list in the product at a redirector that rendered nothing is the
 * dead row action task 30.1 ruled against. Tasks 35.1 … 36.2 built that exit — and *"the link
 * resolves to a step"* is a claim about two screens and a redirect, which no unit test spans.
 *
 * The rest of the list is `reports.spec.ts`'s unit subject: the filter, the sort and the page
 * arithmetic are pure and every branch is asserted there, so this suite asserts what crosses a
 * boundary instead of re-asserting them through a slower surface.
 */
const RUN_PREFIX = `e2e-web-reports-${process.pid}-${Date.now()}`;
const addressFor = (label: string) => `${RUN_PREFIX}-${label}@example.md`;
const PASSWORD = 'Parola123!';

const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

async function signedIn(
  page: Page,
  label: string,
  role?: 'editor' | 'viewer',
): Promise<string> {
  const email = addressFor(label);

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

  const organizationId = await grantMembership({
    email,
    organizationName: `${RUN_PREFIX}-${label}`,
    ...(role ? { role } : {}),
  });
  organizations.push(organizationId);

  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/home');

  return organizationId;
}

test('the index lists a report and its row opens the wizard (UC-17, and the exit that unblocked it)', async ({
  page,
}) => {
  const organizationId = await signedIn(page, 'index');
  const reportId = await seedReport({ organizationId, name: `${RUN_PREFIX}-Brutăria` });

  // Reached through the workspace tier, not by typing the address: the nav entry is part of this
  // task, and §4.2's set holds only the sections that render.
  await page.getByRole('navigation', { name: 'Secțiunile organizației' })
    .getByRole('link', { name: 'Rapoarte' })
    .click();
  await page.waitForURL('**/reports');

  await expect(page.getByRole('heading', { level: 1, name: 'Rapoarte' })).toBeVisible();
  const row = page.getByRole('row').filter({ hasText: `${RUN_PREFIX}-Brutăria` });
  await expect(row).toHaveCount(1);
  // The row names its entity and its year — task 32.2.1's whole reason, and the parent row's
  // deliverable in one assertion.
  // **Exact text, not `toContainText`.** The row also renders `1 ian. – 31 dec. 2026` and
  // `2026-05-01`, so a substring assertion for the year holds even with no year in the row — and
  // `scope.basic_and_comprehensive` *contains* "VSME Basic", so the loose form could not tell the
  // two scopes apart either. Both were true of the first draft.
  await expect(row.getByText('2026', { exact: true })).toHaveCount(1);
  await expect(row.getByText('1 ian. – 31 dec. 2026', { exact: true })).toHaveCount(1);
  await expect(row.getByText('VSME Basic', { exact: true })).toHaveCount(1);
  // DR-4's pins on the screen rather than implied — **both**, which is what task 32.3's
  // "displays its pinned versions" asks for and what `.first()` would have hidden. Two values since
  // task 45.3: the template is EFRAG's release, no longer the taxonomy's date written twice.
  await expect(row.getByText('1.3.0', { exact: true })).toHaveCount(1);
  await expect(row.getByText('2026-05-01', { exact: true })).toHaveCount(1);

  // **The claim the block was about.** The row's *Open*, named for its report since task 288, goes to the report, and
  // the report resolves to a step — two screens and a redirect, which is exactly what did not exist before task 36.
  await row.getByRole('link', { name: `Deschideți raportul ${RUN_PREFIX}-Brutăria pentru 2026`, exact: true }).click();
  await page.waitForURL(`**/reports/${reportId}/B1`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('B1');
});

test('the teaching empty state offers the first report, and the creation flow makes one (UC-18)', async ({
  page,
}) => {
  const organizationId = await signedIn(page, 'create');
  // An entity with a free period and no report: what the creation flow exists to offer.
  await seedOpenPeriod({ organizationId, name: `${RUN_PREFIX}-Aurora` });

  await page.goto('/reports');

  // §4.6: the Index's empty state teaches — it says what a report IS — and offers the first action.
  // Shipping this state with nothing to offer is why 32.3 was built in the same change.
  await expect(page.getByText('Niciun raport deocamdată')).toBeVisible();
  await page.getByRole('link', { name: 'Creați primul raport' }).click();
  await page.waitForURL('**/reports/new');

  // All three questions from the start (task 288): the period says what it waits on, and a create pressed too early
  // says which answer is missing rather than doing nothing.
  await expect(page.getByText('Alegeți întâi entitatea. Perioadele ei apar aici.', { exact: true })).toBeVisible();
  const submit = page.getByRole('button', { name: 'Creați raportul' });
  await submit.click();
  await expect(page.getByText('Alegeți întâi entitatea pentru care se face raportul.', { exact: true })).toHaveCount(1);
  await expect(page).toHaveURL(/\/reports\/new$/u);

  // The first two choices are kept in the address (UX-4) — asserted by reloading on the half-made choice rather than by
  // trusting the component to have kept it.
  await page.getByRole('radio', { name: `${RUN_PREFIX}-Aurora` }).check();
  await page.waitForURL(/\/reports\/new\?entity=/u);
  await page.getByRole('radio', { name: /^2026/u }).check();
  await page.waitForURL(/period=/u);
  await page.reload();
  await expect(page.getByRole('radio', { name: /^2026/u })).toBeChecked();

  // **Task 32.3's deliverable: the pin is on the screen before the report exists.** DR-4 is only
  // checkable by a reader if it is shown, and this is the moment it decides what the report becomes.
  await expect(page.getByText('Șablon')).toBeVisible();
  await expect(page.getByText('Taxonomie')).toBeVisible();
  // **A count, not `.first()`.** Two pins are intended — template and taxonomy, which FR-69
  // migrates independently — so `.first()` would have left the assertion green with either one
  // gone, on the screen whose whole deliverable is that both are checkable.
  await expect(page.getByText('1.3.0', { exact: true })).toHaveCount(1);
  await expect(page.getByText('2026-05-01', { exact: true })).toHaveCount(1);

  // A period id that names nothing must not reach the write — a stale link, or a period that
  // gained a report since the page was opened. No period is chosen, and the create asks for one rather than 409-ing.
  const chosen = new URL(page.url());
  const entityParam = chosen.searchParams.get('entity') ?? '';
  await page.goto(`/reports/new?entity=${entityParam}&period=00000000-0000-7000-8000-000000000000`);
  await expect(page.getByRole('radio', { name: /^2026/u })).not.toBeChecked();
  await submit.click();
  await expect(page.getByText('Alegeți perioada pe care o acoperă raportul.', { exact: true })).toHaveCount(1);
  await page.goBack();

  // Back is a document load of its own, so this press may come before React has the button.
  await untilHydrated(submit);
  await submit.click();
  // Straight into the wizard at the step work should start on — the created report carries the
  // period's pins, which the API copies rather than re-resolving (task 31.3).
  await page.waitForURL(/\/reports\/[0-9a-f-]+\/B1$/u);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('B1');

  // And it is on the list it was created from.
  await page.goto('/reports');
  await expect(page.getByRole('row').filter({ hasText: `${RUN_PREFIX}-Aurora` })).toHaveCount(1);
});

test('the creation flow offers no archived entity, and an address naming one chooses nothing (task 187)', async ({
  page,
}) => {
  // FR-20 and §12.5.6's task-187 row: S-39 lists active entities only, and `?entity=` naming an archived one — S-05's
  // old link, a bookmark — reads as no choice made, rather than drawing its periods under a choice the api refuses.
  const organizationId = await signedIn(page, 'archivedcreate');
  await seedOpenPeriod({ organizationId, name: `${RUN_PREFIX}-Activa` });
  const { entityId: archivedId } = await seedOpenPeriod({ organizationId, name: `${RUN_PREFIX}-Veche`, archived: true });

  await page.goto('/reports/new');
  await expect(page.getByRole('radio', { name: `${RUN_PREFIX}-Activa` })).toHaveCount(1);
  await expect(page.getByText(`${RUN_PREFIX}-Veche`)).toHaveCount(0);

  await page.goto(`/reports/new?entity=${archivedId}`);
  // The active entity still offered, so the absences below are the page's answer and not an empty one.
  await expect(page.getByRole('radio', { name: `${RUN_PREFIX}-Activa` })).toHaveCount(1);
  await expect(page.getByText(`${RUN_PREFIX}-Veche`)).toHaveCount(0);
  // No period is offered, since no entity is chosen.
  await expect(page.getByRole('radio', { name: /^2026/u })).toHaveCount(0);
  await expect(page.getByText('Alegeți întâi entitatea. Perioadele ei apar aici.', { exact: true })).toBeVisible();
});

test('a filtered-to-nothing list offers the filter back, not the teaching state', async ({ page }) => {
  const organizationId = await signedIn(page, 'filter');
  await seedReport({ organizationId, name: `${RUN_PREFIX}-Lina` });

  // §4.6 requires the two empty states to be different screens, and this is the one a unit test
  // cannot see: the shell chooses between them from `matched` and `total`, and the choice is only
  // observable rendered.
  await page.goto('/reports?year=1999');

  await expect(page.getByText('Niciun raport nu corespunde filtrului')).toBeVisible();
  await expect(page.getByText('Niciun raport deocamdată')).toHaveCount(0);

  await page.getByRole('button', { name: 'Ștergeți filtrele' }).click();
  await expect(page.getByRole('row').filter({ hasText: `${RUN_PREFIX}-Lina` })).toHaveCount(1);
});

test('S-06 takes S-13’s conventions — *new report* in the filter row, and a trail and a way back up from the creation flow', async ({
  page,
}) => {
  // 30 Sep 2026, project owner: the action stands where S-13's and S-14's do, and the creation flow had no way back
  // but *cancel* at the foot of its last decision and the workspace tier.
  const organizationId = await signedIn(page, 'wayup');
  await seedReport({ organizationId, name: `${RUN_PREFIX}-Tipografia` });

  await page.goto('/reports');

  // One *new report*, at the end of the filter row on the facets' baseline — the heading no longer carries it, so a
  // button left there would stand above the facets and fail the first measure.
  const add = page.getByRole('link', { name: 'Raport nou' });
  await expect(add).toHaveCount(1);
  const addBox = await add.boundingBox();
  const lastFacet = await page.getByLabel('Starea', { exact: true }).boundingBox();
  expect(addBox && lastFacet && Math.abs(addBox.y + addBox.height - (lastFacet.y + lastFacet.height))).toBeLessThanOrEqual(1);
  expect(addBox && lastFacet && addBox.x > lastFacet.x + lastFacet.width).toBe(true);

  await add.click();
  await page.waitForURL('**/reports/new');

  // The trail names S-06 as S-06 names itself, and this page is current.
  const trail = page.getByRole('navigation', { name: 'Firimituri' });
  await expect(trail.getByRole('link', { name: 'Rapoarte' })).toHaveAttribute('href', /\/reports$/u);
  await expect(trail.locator('[aria-current="page"]')).toHaveText('Raport nou');

  // *Back* leads up to S-06, from a half-made choice as well — the owner's choice over following the origin.
  await page.getByRole('radio', { name: `${RUN_PREFIX}-Tipografia` }).check();
  await page.waitForURL(/\/reports\/new\?entity=/u);
  await page.getByRole('link', { name: 'Înapoi la rapoarte' }).click();
  await page.waitForURL('**/reports');
  await expect(page.getByRole('heading', { level: 1, name: 'Rapoarte' })).toBeVisible();
});

test('the screen is live in all three locales', async ({ page }) => {
  const organizationId = await signedIn(page, 'locales');
  await seedReport({ organizationId, name: `${RUN_PREFIX}-Locale` });

  await page.goto('/reports');
  await expect(page.getByRole('heading', { level: 1, name: 'Rapoarte' })).toBeVisible();

  await page.goto('/en/reports');
  await expect(page.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible();

  await page.goto('/ru/reports');
  await expect(page.getByRole('heading', { level: 1, name: 'Отчёты' })).toBeVisible();
});

/**
 * FR-25's other half: *"a view-only member sees the same entries and **no edit affordances**"*, and
 * §5's S-06 States row calls it `read-only (view-only membership)`.
 *
 * **Written because the refusal had no failing state**: every other journey here signs in as an
 * administrator, so deleting the *new report* button's check of the role changed nothing any test observed. The
 * entries are the assertion's other half — hiding the row as well as the button would be a
 * different defect satisfying the same "no button" check.
 */
test('a view-only member sees the reports and none of the writes (FR-25)', async ({ page }) => {
  const organizationId = await signedIn(page, 'viewer', 'viewer');
  await seedReport({ organizationId, name: `${RUN_PREFIX}-Viewer` });

  await page.goto('/reports');

  await expect(page.getByRole('row').filter({ hasText: `${RUN_PREFIX}-Viewer` })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Raport nou' })).toHaveCount(0);
});

/** The same clause on the empty state, whose action is the same write. */
test('a view-only member is taught what a report is, and offered no button (FR-25)', async ({
  page,
}) => {
  await signedIn(page, 'viewer-empty', 'viewer');

  await page.goto('/reports');

  await expect(page.getByText('Niciun raport deocamdată')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Creați primul raport' })).toHaveCount(0);
});

/**
 * Task 203 (`design_spec.md` §4.7, UX-141): S-06 searches its entity names and fiscal years, and offers 25 / 50 / 100
 * rows — both submitted into the address, so a reload and a shared link show the same list.
 */
test('searches the reports and offers a page size, both kept in the address (UX-141)', async ({ page }) => {
  const organizationId = await signedIn(page, 'search');
  await seedReport({ organizationId, name: `${RUN_PREFIX}-Brutăria` });
  await seedReport({ organizationId, name: `${RUN_PREFIX}-Moara` });
  await page.goto('/reports');
  const rowOf = (name: string) => page.getByRole('row').filter({ hasText: `${RUN_PREFIX}-${name}` });
  await expect(rowOf('Brutăria')).toHaveCount(1);

  await page.getByRole('searchbox', { name: 'Căutați după entitate sau an fiscal' }).fill('moara');
  await page.getByRole('button', { name: 'Căutați', exact: true }).click();
  await page.waitForURL('**/reports?q=moara');
  await expect(rowOf('Moara')).toHaveCount(1);
  await expect(rowOf('Brutăria')).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Rânduri pe pagină' }).click();
  await page.getByRole('option', { name: '50', exact: true }).click();
  // The view writes its size before its term, so the address reads `?onpage=50&q=moara`.
  await page.waitForURL('**/reports?onpage=50&q=moara');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Rânduri pe pagină' })).toHaveText('50');
  await expect(rowOf('Moara')).toHaveCount(1);

  await page.getByRole('button', { name: 'Ștergeți căutarea', exact: true }).click();
  await page.waitForURL('**/reports?onpage=50');
  await expect(rowOf('Brutăria')).toHaveCount(1);
});

/**
 * UC-213 (task 192; FR-210; `design_spec.md` S-06's and S-07's amendments of 12 Oct 2026): the administrator's ⋯ deletes
 * a report from its row or from S-07's bar, behind the consequence dialogue, and S-06 says so; a report whose period is
 * locked keeps the item, disabled, saying why; and anyone else is offered no ⋯ at all.
 */
test('an administrator deletes a report from its row, and the list says so — a locked one says why it cannot be (task 192)', async ({
  page,
}) => {
  const organizationId = await signedIn(page, 'delete-row');
  const entity = `${RUN_PREFIX}-Ștearsă`;
  const reportId = await seedReport({ organizationId, name: entity });
  // A locked FY2025 beside it, of the same entity.
  await seedPriorPeriod({ organizationId, reportId, values: {} });
  await page.goto('/reports');

  const lockedMenu = page.getByRole('button', { name: `Mai multe acțiuni pentru raportul ${entity} pentru 2025` });
  await untilHydrated(lockedMenu);
  await lockedMenu.click();
  await expect(
    page.getByRole('menuitem', { name: 'Ștergeți acest raport — nu cât timp perioada lui este blocată' }),
  ).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: `Mai multe acțiuni pentru raportul ${entity} pentru 2026` }).click();
  await page.getByRole('menuitem', { name: 'Ștergeți acest raport…' }).click();
  const dialogue = page.getByRole('alertdialog', { name: 'Ștergeți acest raport?' });
  await expect(dialogue).toContainText(`Raportul ${entity} pentru 2026`);
  await dialogue.getByRole('button', { name: 'Ștergeți raportul' }).click();

  await page.waitForURL('**/reports?deleted=report');
  await expect(page.getByRole('status').filter({ hasText: 'Raportul a fost șters' })).toBeVisible();
  const table = page.getByRole('table');
  await expect(table.getByRole('row')).toHaveCount(2);
  await expect(table.getByText('2025', { exact: true })).toBeVisible();
});

test('S-07’s bar deletes the report it is in, and lands on the list (task 192)', async ({ page }) => {
  const organizationId = await signedIn(page, 'delete-bar');
  const reportId = await seedReport({ organizationId, name: `${RUN_PREFIX}-Ștearsă din pas` });
  await page.goto(`/reports/${reportId}/B1`);

  // At this width the bar's buttons stand and its ⋯ holds what they do not; the compact one is not drawn.
  const menu = page.getByRole('button', { name: 'Mai multe acțiuni pentru acest raport' });
  await untilHydrated(menu);
  await menu.click();
  await page.getByRole('menuitem', { name: 'Ștergeți acest raport…' }).click();
  await page.getByRole('alertdialog', { name: 'Ștergeți acest raport?' }).getByRole('button', { name: 'Ștergeți raportul' }).click();

  await page.waitForURL('**/reports?deleted=report');
  await expect(page.getByRole('status').filter({ hasText: 'Raportul a fost șters' })).toBeVisible();
  // Every route over it answers as for a report that never existed.
  const gone = await page.goto(`/reports/${reportId}/B1`);
  expect(gone?.status()).toBe(404);
});

test('an editor is offered no deletion, on the list or in the bar (task 192)', async ({ page }) => {
  const organizationId = await signedIn(page, 'delete-editor', 'editor');
  const reportId = await seedReport({ organizationId, name: `${RUN_PREFIX}-Neatinsă` });
  await page.goto('/reports');
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(2);
  // Opening is the row's own button (task 288), and what the ⋯ held besides is a filed row's file and the deletion,
  // which stays the Organization Administrator's alone — so an editor's row under way has no ⋯ at all.
  await expect(page.getByRole('link', { name: /^Deschideți raportul/u })).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Mai multe acțiuni pentru raportul/u })).toHaveCount(0);
  await page.goto(`/reports/${reportId}/B1`);
  await expect(page.getByRole('link', { name: 'Exportați', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mai multe acțiuni pentru acest raport' })).toHaveCount(0);
});


/**
 * FR-20's behaviour 7 (task 214; `design_spec.md` S-06's and S-07's amendments of 12 Oct 2026): a report opened before
 * its entity was archived keeps its row, its ⋯ saying why it cannot be deleted, and opens read-only — the archive named
 * as the cause, nothing offered to restore editing — while the check is still offered.
 */
test('a report on an archived entity reads only, says the archive is why, and cannot be deleted (task 214)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const organizationId = await signedIn(page, 'archived-report');
  const entity = `${RUN_PREFIX}-Vândută`;
  const reportId = await seedReport({ organizationId, name: entity, archived: true });

  await page.goto('/reports');
  const menu = page.getByRole('button', { name: `Mai multe acțiuni pentru raportul ${entity} pentru 2026` });
  await untilHydrated(menu);
  await menu.click();
  await expect(
    page.getByRole('menuitem', { name: 'Ștergeți acest raport — se păstrează, entitatea lui a fost arhivată' }),
  ).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Escape');

  await page.goto(`/reports/${reportId}/B1`);
  await expect(page.getByText('Entitatea a fost arhivată', { exact: true })).toBeVisible();
  await expect(page.getByText(/Raportul poate fi citit, dar nu modificat, iar arhivarea nu se poate anula\./u)).toBeVisible();
  // Read-only: the question shows its answer, and no field takes one.
  await expect(page.getByRole('group', { name: 'Cifra de afaceri', exact: true }).getByRole('textbox')).toHaveCount(0);
  // And the check is still offered (row (2)).
  await expect(
    page.getByRole('region', { name: 'Verificarea raportului' }).getByRole('button', { name: 'Verificați raportul' }),
  ).toHaveCount(1);
});

/**
 * **D-A's scope on S-39 and S-07** (task 78; FR-177; `design_spec.md` S-39 and S-07's amendment of 27 Oct 2026): chosen
 * at creation, added from the module list, taken off from the bar — each through the product's own path. What the api
 * keeps and refuses is `wizard.e2e-spec.ts`'s; what only a browser shows is that each control is where the spec puts it
 * and lands where it says.
 */
test('the creation flow asks the scope, Basic chosen, and a report made with the Comprehensive Module lists C1 … C9 (task 78.4)', async ({
  page,
}) => {
  const organizationId = await signedIn(page, 'scope-create');
  await seedOpenPeriod({ organizationId, name: `${RUN_PREFIX}-Cuprinzătoare` });

  await page.goto('/reports/new');
  await page.getByRole('radio', { name: `${RUN_PREFIX}-Cuprinzătoare` }).check();
  await page.waitForURL(/\/reports\/new\?entity=/u);
  await page.getByRole('radio', { name: /^2026/u }).check();
  await page.waitForURL(/period=/u);

  // The third question, two answers, Basic chosen until the reader chooses otherwise (FR-177's default).
  const scope = page.getByRole('radiogroup', { name: 'Ce cuprinde raportul' });
  await expect(scope.getByRole('radio')).toHaveCount(2);
  await expect(scope.getByRole('radio', { name: /^Modulul de bază Cele unsprezece/u })).toBeChecked();
  const comprehensive = scope.getByRole('radio', { name: /^Modulul de bază și cel cuprinzător/u });
  await untilHydrated(comprehensive);
  await comprehensive.check();

  await page.getByRole('button', { name: 'Creați raportul' }).click();
  await page.waitForURL(/\/reports\/[0-9a-f-]+\/B1$/u);

  // Opened with the Comprehensive Module listed after the Basic — C1 through C9 — and no offer to add what it holds.
  const rail = page.getByRole('navigation', { name: 'Secțiunile raportului' });
  // Folded while the reader is in the Basic one, and opened by its heading (task 290).
  await expect(rail.getByRole('link', { name: /^C\d — /u })).toHaveCount(0);
  await rail.getByText('Modulul cuprinzător', { exact: true }).click();
  await expect(rail.getByRole('link', { name: /^C\d — /u })).toHaveCount(9);
  await expect(rail.getByRole('link', { name: 'C1 — Strategie și model de afaceri', exact: true })).toBeVisible();
  await expect(rail.getByRole('button', { name: 'Adăugați C1 – C9' })).toHaveCount(0);
  // B1's basis is the scope it was created with, in words.
  await expect(
    page
      .getByRole('group', { name: 'Baza de întocmire (numai Modulul de bază sau Modulul de bază și cel cuprinzător)' })
      .getByText('Opțiunea B (Modulul de bază și Modulul cuprinzător)', { exact: true }),
  ).toBeVisible();
});

test('a Basic report adds the Comprehensive Module from its list and lands on C1 (task 78.3; UC-192)', async ({ page }) => {
  const organizationId = await signedIn(page, 'scope-raise');
  const reportId = await seedReport({ organizationId, name: `${RUN_PREFIX}-Extinsă` });
  await page.goto(`/reports/${reportId}/B1`);

  const rail = page.getByRole('navigation', { name: 'Secțiunile raportului' });
  await expect(rail.getByText('Modulul cuprinzător nu face parte din acest raport.', { exact: true })).toBeVisible();
  await expect(rail.getByRole('link', { name: /^C\d — /u })).toHaveCount(0);
  const add = rail.getByRole('button', { name: 'Adăugați C1 – C9' });
  await untilHydrated(add);
  await untilCookieBanner(page);
  await add.click();

  await page.waitForURL(`**/reports/${reportId}/C1`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('C1');
  await expect(rail.getByRole('link', { name: /^C\d — /u })).toHaveCount(9);
  await expect(rail.getByRole('button', { name: 'Adăugați C1 – C9' })).toHaveCount(0);
});

test('the bar takes the Comprehensive Module off behind a dialogue, and the report is Basic again (task 78.3)', async ({
  page,
}) => {
  // As an editor: both changes are any writer's, where the deletion beside them is the administrator's alone.
  const organizationId = await signedIn(page, 'scope-lower', 'editor');
  const reportId = await seedReport({ organizationId, name: `${RUN_PREFIX}-Restrânsă` });
  await page.goto(`/reports/${reportId}/B1`);
  // Raised through the list first, the one way a seeded Basic report gains the module.
  const rail = page.getByRole('navigation', { name: 'Secțiunile raportului' });
  const add = rail.getByRole('button', { name: 'Adăugați C1 – C9' });
  await untilHydrated(add);
  await untilCookieBanner(page);
  await add.click();
  await page.waitForURL(`**/reports/${reportId}/C1`);

  const menu = page.getByRole('button', { name: 'Mai multe acțiuni pentru acest raport' });
  await untilHydrated(menu);
  await menu.click();
  await page.getByRole('menuitem', { name: 'Eliminați Modulul cuprinzător…' }).click();
  const dialogue = page.getByRole('alertdialog', { name: 'Eliminați Modulul cuprinzător din acest raport?' });
  // Nothing answered in C1 … C9 yet, so the dialogue says so — and says every answer is kept either way.
  await expect(dialogue.getByText(/^Nicio secțiune a Modulului cuprinzător nu are încă răspunsuri\./u)).toBeVisible();
  await expect(dialogue.getByText(/^Toate răspunsurile rămân păstrate/u)).toBeVisible();
  await dialogue.getByRole('button', { name: 'Eliminați modulul' }).click();

  // The report's own address resolves to where work resumes, among the eleven.
  await page.waitForURL(new RegExp(`/reports/${reportId}/B\\d+$`, 'u'));
  await expect(rail.getByRole('link', { name: /^C\d — /u })).toHaveCount(0);
  await expect(rail.getByRole('button', { name: 'Adăugați C1 – C9' })).toBeVisible();
  // C1's address is a module this report no longer carries.
  const gone = await page.goto(`/reports/${reportId}/C1`);
  expect(gone?.status()).toBe(404);
});
