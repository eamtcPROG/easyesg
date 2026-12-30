import { expect, test, type Page } from '../support/test';
import {
  cleanupAccounts,
  cleanupOrganizations,
  grantMembership,
  seedOpenPeriod,
  verificationTokenFor,
} from './support/db';
import { accountTrigger, confirmFromAnotherDevice, signOut } from './support/session';

/**
 * S-13 in a real browser (UC-51 … UC-55; FR-16 … FR-20; tasks 30.4.2, 30.4.3, 175 and 177).
 *
 * What only a round trip shows here is the classifier reaching the screen as **words**: the picker
 * searches a vocabulary of a thousand entries through a Server Action, the list resolves the codes an entity
 * already holds through a second mode of the same route, and the code that gets stored is the key
 * while everything the reader sees is a sentence. Three tasks' code has to agree for that, and
 * nothing hermetic can see it.
 *
 * Archiving is driven end to end for the same reason — §6.14's consequence dialogue names what
 * survives, and FR-20's guarantee is that the entity leaves selection while its reports do not.
 */
const RUN_PREFIX = `e2e-web-entities-${process.pid}-${Date.now()}`;
const addressFor = (label: string) => `${RUN_PREFIX}-${label}@example.md`;
const PASSWORD = 'Parola123!';

const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

async function signedIn(page: Page, label: string, role?: 'editor' | 'viewer'): Promise<void> {
  const email = addressFor(label);

  await page.goto('/register');
  await page.getByLabel('Prenume').fill('Ana');
  await page.getByLabel('Nume de familie').fill('Popescu');
  await page.getByLabel('E-mail de serviciu').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox', { name: /Am citit și accept/ }).check();
  await page.getByRole('button', { name: 'Creați contul' }).click();
  await page.waitForURL('**/verify');
  await confirmFromAnotherDevice(page, await verificationTokenFor(email));

  organizations.push(
    await grantMembership({ email, organizationName: `${RUN_PREFIX}-${label}`, role }),
  );

  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/home');
}

test('the first-use empty state teaches, and creating from it lands on the record', async ({
  page,
}) => {
  await signedIn(page, 'create');
  await page.goto('/entities');

  // §4.6: an Index "always has an empty state that teaches" — naming the object and offering the
  // one action that makes it, rather than a bare "no data".
  await expect(page.getByText('Nu aveți încă nicio entitate')).toBeVisible();
  await page.getByRole('link', { name: 'Adăugați prima entitate' }).click();
  await page.waitForURL('**/entities/new');

  await page.getByLabel('Denumirea entității').fill(`${RUN_PREFIX} Brutăria`);

  // The classifier, searched by a word rather than a code — the whole point of task 30.4.1.
  await page.getByLabel(/Activitățile entității/).fill('brutarie');
  const option = page.getByRole('option').first();
  await expect(option).toBeVisible();
  await option.press('Enter');

  // Chosen codes render as words with the key beside them; the key is what gets stored.
  await expect(page.getByText('10.7', { exact: false })).toBeVisible();

  await page.getByRole('button', { name: 'Adăugați entitatea' }).click();
  // Created entities get an address of their own, so a refresh does not make a second one.
  await page.waitForURL(/\/entities\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`${RUN_PREFIX} Brutăria`);

  // And the list now shows it, with its activity in words rather than as `10.7`.
  await page.goto('/entities');
  const row = page.getByRole('row').filter({ hasText: `${RUN_PREFIX} Brutăria` });
  await expect(row).toHaveCount(1);
  await expect(row.getByText('Fabricarea produselor de brutărie')).toBeVisible();

  // An entity with no periods is the one whose reader most needs S-14, where the first is opened — so *none* is a link.
  await expect(
    page.getByRole('link', { name: `Nicio perioadă încă — perioadele de raportare ale entității ${RUN_PREFIX} Brutăria` }),
  ).toHaveAttribute('href', /\/entities\/[0-9a-f-]{36}\/periods\?from=entities$/);

  // 29 Sep 2026, project owner: the row says how to reach it — since task 288 a button in words, *Open*, named for it.
  await page.getByRole('link', { name: `Deschideți entitatea ${RUN_PREFIX} Brutăria`, exact: true }).click();
  await page.waitForURL(/\/entities\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`${RUN_PREFIX} Brutăria`);
});

/**
 * The connection lost under a search, which only a browser can lose: the call to the server rejects there, and a
 * rejection nobody catches takes the whole form off the screen with what was typed into it.
 */
test('a search that cannot be made says so, keeps the form, and works again with the connection', async ({
  page,
  context,
}) => {
  await signedIn(page, 'search-lost');
  await page.goto('/entities/new');
  const name = page.getByLabel('Denumirea entității');
  const activity = page.getByRole('combobox', { name: /Activitățile entității/ });
  await name.fill(`${RUN_PREFIX} Moara`);

  await context.setOffline(true);
  await activity.fill('brutarie');

  const list = page.getByRole('listbox');
  await expect(list).toContainText('Activitățile nu pot fi căutate acum');
  await expect(list).not.toContainText('Nicio activitate nu corespunde');
  await expect(name).toHaveValue(`${RUN_PREFIX} Moara`);

  await context.setOffline(false);
  await activity.fill('brutari');
  await expect(page.getByRole('option').first()).toBeVisible();
});

/**
 * A save pressed with no connection, on the form with most to lose (task 311). Every screen's save goes through the one
 * helper, and a lint rule refuses one that does not; what only a browser shows is that the page is still there.
 */
test('a save that cannot be sent keeps the form and what was typed, says so, and is sent with the connection', async ({
  page,
  context,
}) => {
  await signedIn(page, 'save-lost');
  await page.goto('/entities/new');
  const name = page.getByLabel('Denumirea entității');
  const save = page.getByRole('button', { name: 'Adăugați entitatea' });
  await name.fill(`${RUN_PREFIX} Fabrica`);
  await page.getByLabel(/Activitățile entității/).fill('brutarie');
  await page.getByRole('option').first().press('Enter');

  await context.setOffline(true);
  await save.click();

  await expect(page.getByText('Serverul nu poate fi contactat')).toBeVisible();
  await expect(name).toHaveValue(`${RUN_PREFIX} Fabrica`);
  await expect(page.getByText('10.7', { exact: false })).toBeVisible();

  await context.setOffline(false);
  await save.click();
  await page.waitForURL(/\/entities\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`${RUN_PREFIX} Fabrica`);
});

/** The frame's sign-out, whose control is gone by the time it fails: said below the band, over a page that stays. */
test('a sign-out that cannot be sent keeps the page, says the reader is still signed in, and is sent with the connection', async ({
  page,
  context,
}) => {
  await signedIn(page, 'sign-out-lost');
  await page.goto('/entities/new');
  const name = page.getByLabel('Denumirea entității');
  await name.fill(`${RUN_PREFIX} Depozitul`);

  await context.setOffline(true);
  await accountTrigger(page, { email: addressFor('sign-out-lost') }).click();
  await page.getByRole('menuitem', { name: 'Ieșiți din cont' }).click();

  await expect(page.getByText('Nu ați ieșit din cont')).toBeVisible();
  // The menu goes with the press, or it would cover what was just said.
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(name).toHaveValue(`${RUN_PREFIX} Depozitul`);

  await context.setOffline(false);
  await signOut(page, addressFor('sign-out-lost'));
});

test('each entity leads to its reporting periods, from the list and from its record', async ({ page }) => {
  // 29 Sep 2026, project owner: S-14 had shipped with no way in from S-13 but a typed address.
  await signedIn(page, 'periods');
  const organizationId = organizations[organizations.length - 1];
  const name = `${RUN_PREFIX} Panificația`;
  const { entityId, periodId } = await seedOpenPeriod({ organizationId, name });

  // The list's cell: the year with S-14's standing word, the whole of it one link named for its row.
  await page.goto('/entities');
  const cell = page.getByRole('link', { name: `2026 Deschisă — perioadele de raportare ale entității ${name}` });
  await expect(cell).toHaveText('2026 Deschisă');
  await cell.click();
  await page.waitForURL(`**/entities/${entityId}/periods?from=entities`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Perioade de raportare');

  // 30 Sep 2026, project owner: the arrow returns to where the reader came from — here, the list of entities.
  const toEntities = page.getByRole('link', { name: 'Înapoi la entitățile raportoare' });
  await expect(toEntities).toHaveAttribute('href', /\/entities$/);

  // It keeps that through a filter and through a period's record and back.
  await page.getByLabel('Filtrați după stare').click();
  await page.getByRole('option', { name: 'Doar deschise' }).click();
  await page.waitForURL(/[?&]from=entities/);
  await page.getByRole('link', { name: 'Vedeți perioada 2026', exact: true }).click();
  await page.waitForURL(`**/entities/${entityId}/periods/${periodId}?from=entities`);
  await page.getByRole('link', { name: 'Înapoi la perioadele de raportare' }).click();
  await page.waitForURL(`**/entities/${entityId}/periods?from=entities`);
  await toEntities.click();
  await page.waitForURL(/\/entities$/);

  // 30 Sep 2026, project owner: and the row says so, since a reader may not know the cell is a link — from its ⋯ since
  // 19 Oct 2026.
  await page.getByRole('button', { name: `Mai multe acțiuni pentru ${name}`, exact: true }).click();
  await page.getByRole('menuitem', { name: 'Perioade', exact: true }).click();
  await page.waitForURL(`**/entities/${entityId}/periods?from=entities`);

  // The record's side card: the year leads to its period, and the link beneath to the entity's whole list.
  await page.goto(`/entities/${entityId}`);
  const panel = page.getByRole('region', { name: 'Perioadele entității' });
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  await expect(panel.getByRole('listitem')).toContainText('Deschisă');
  await panel.getByRole('link', { name: '2026', exact: true }).click();
  await page.waitForURL(`**/entities/${entityId}/periods/${periodId}?from=entity`);

  // Opened from the entity, the arrow returns to the entity.
  await page.goto(`/entities/${entityId}`);
  await panel.getByRole('link', { name: 'Perioade de raportare', exact: true }).click();
  await page.waitForURL(`**/entities/${entityId}/periods?from=entity`);
  await page.getByRole('link', { name: `Înapoi la ${name}` }).click();
  await page.waitForURL(new RegExp(`/entities/${entityId}$`));

  // Like *Back* and the breadcrumb, the card asks before an unsaved edit is lost.
  await page.goto(`/entities/${entityId}`);
  await page.getByLabel('Denumirea entității').fill(`${name} — ciornă`);
  await panel.getByRole('link', { name: 'Perioade de raportare', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Rămâneți pe pagină' }).click();
  await expect(page).toHaveURL(new RegExp(`/entities/${entityId}$`));
  await expect(page.getByLabel('Denumirea entității')).toHaveValue(`${name} — ciornă`);
});

test('S-14 carries S-13’s way back — a trail, a way back, the action in the filter row, and a question before a loss', async ({
  page,
}) => {
  // 30 Sep 2026, project owner: S-14 did not respect the conventions S-13 had set.
  await signedIn(page, 'wayup');
  const organizationId = organizations[organizations.length - 1];
  const name = `${RUN_PREFIX} Cofetăria`;
  // The year list is built around the current year, so the seeded period takes it and next year is the free one.
  const thisYear = new Date().getFullYear();
  const nextYear = String(thisYear + 1);
  const { entityId, periodId } = await seedOpenPeriod({ organizationId, name, fiscalYear: thisYear });
  const trail = page.getByRole('navigation', { name: 'Firimituri' });

  // The list: its trail names the entity, each step as the page it leads to names itself.
  await page.goto(`/entities/${entityId}/periods`);
  await expect(trail.getByRole('link', { name: 'Entități raportoare' })).toHaveAttribute('href', /\/entities$/);
  await expect(trail.getByRole('link', { name, exact: true })).toHaveAttribute('href', new RegExp(`/entities/${entityId}$`));
  await expect(trail.locator('[aria-current="page"]')).toHaveText('Perioade de raportare');

  // Opening a period stands at the end of the filter row, on the facet's baseline, as S-13's add action does.
  const open = page.getByRole('link', { name: 'Deschideți o perioadă' });
  const openBox = await open.boundingBox();
  const facetBox = await page.getByLabel('Filtrați după stare').boundingBox();
  expect(openBox && facetBox && Math.abs(openBox.y + openBox.height - (facetBox.y + facetBox.height))).toBeLessThanOrEqual(1);
  expect(openBox && facetBox && openBox.x > facetBox.x + facetBox.width).toBe(true);

  // Each row ends in its one action, *View*, named for its year — and no ⋯, since a period's other acts are its record's.
  await expect(page.getByRole('link', { name: `Vedeți perioada ${thisYear}`, exact: true })).toHaveAttribute(
    'href',
    new RegExp(`/entities/${entityId}/periods/${periodId}$`),
  );

  await expect(page.getByRole('table').getByRole('button', { name: /^Mai multe acțiuni/u })).toHaveCount(0);

  // *Back* leads up to the entity, the trail's last step.
  await page.getByRole('link', { name: `Înapoi la ${name}` }).click();
  await page.waitForURL(new RegExp(`/entities/${entityId}$`));

  // A period's record: the list is a step, the record is current, and *Back* leads to the list.
  await page.goto(`/entities/${entityId}/periods/${periodId}`);
  await expect(trail.getByRole('link', { name: 'Perioade de raportare' })).toHaveAttribute(
    'href',
    new RegExp(`/entities/${entityId}/periods$`),
  );
  await expect(trail.locator('[aria-current="page"]')).toHaveText(`Perioada ${thisYear}`);
  await page.getByRole('link', { name: 'Înapoi la perioadele de raportare' }).click();
  await page.waitForURL(`**/entities/${entityId}/periods`);

  await open.click();
  await page.waitForURL(`**/entities/${entityId}/periods/new`);
  await expect(trail.locator('[aria-current="page"]')).toHaveText('Perioadă nouă');

  // Nothing is chosen yet, and a save pressed now names every missing field — on the field and in a summary (UX-111).
  const year = page.getByRole('combobox', { name: 'Anul fiscal' });
  await expect(year).toHaveText('Alegeți anul');
  await page.getByRole('button', { name: 'Deschideți perioada' }).click();
  const summary = page.getByRole('alert').filter({ hasText: 'Câteva câmpuri au nevoie de atenție' });
  await expect(summary.getByRole('link')).toHaveText([
    'Alegeți anul fiscal al perioadei.',
    'Introduceți prima zi a perioadei.',
    'Introduceți ultima zi a perioadei.',
  ]);
  await expect(year).toHaveAttribute('aria-invalid', 'true');

  // The year is chosen from a list: this year is the seeded period's and says so; next year fills the empty dates.
  await year.click();
  await expect(page.getByRole('option', { name: new RegExp(`^${thisYear}`) })).toHaveAttribute('aria-disabled', 'true');
  await page.getByRole('option', { name: nextYear, exact: true }).click();
  await expect(year).toHaveText(nextYear);
  await expect(page.getByLabel('Prima zi a perioadei', { exact: true })).toHaveValue(`${nextYear}-01-01`);
  await expect(page.getByLabel('Ultima zi a perioadei', { exact: true })).toHaveValue(`${nextYear}-12-31`);
  await expect(summary).toHaveCount(0);

  // The form asks before the chosen year is lost, and keeps it on *stay*.
  await page.getByRole('link', { name: 'Înapoi la perioadele de raportare' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('Plecați fără să salvați?');
  await question.getByRole('button', { name: 'Rămâneți pe pagină' }).click();
  await expect(page).toHaveURL(/\/periods\/new$/);
  await expect(year).toHaveText(nextYear);

  await trail.getByRole('link', { name: 'Perioade de raportare' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Plecați fără să salvați' }).click();
  await page.waitForURL(`**/entities/${entityId}/periods`);
});

test('a year another tab took meanwhile is refused beside the year, under the api’s own sentence (task 186)', async ({
  page,
  context,
}) => {
  // 5 Oct 2026, project owner (182/10): the api refuses a held year, and a refusal the list could not prevent — a race,
  // or another client — is shown beside the year as an overlap is shown beside the dates.
  await signedIn(page, 'yeartaken');
  const organizationId = organizations[organizations.length - 1];
  const name = `${RUN_PREFIX} Patiseria`;
  const thisYear = new Date().getFullYear();
  const nextYear = String(thisYear + 1);
  const { entityId } = await seedOpenPeriod({ organizationId, name, fiscalYear: thisYear });
  const create = page.getByRole('button', { name: 'Deschideți perioada' });

  // This form is drawn while next year is free, and next year is chosen…
  await page.goto(`/entities/${entityId}/periods/new`);
  const year = page.getByRole('combobox', { name: 'Anul fiscal' });
  await year.click();
  await page.getByRole('option', { name: nextYear, exact: true }).click();

  // …and another tab, the same administrator's, opens next year's period before this one saves.
  const other = await context.newPage();
  await other.goto(`/entities/${entityId}/periods/new`);
  await other.getByRole('combobox', { name: 'Anul fiscal' }).click();
  await other.getByRole('option', { name: nextYear, exact: true }).click();
  await other.getByRole('button', { name: 'Deschideți perioada' }).click();
  await other.waitForURL(new RegExp(`/entities/${entityId}/periods/[0-9a-f-]{36}`));
  await other.close();

  await create.click();
  // The api's sentence stands above the form, and the year — not the dates — is marked beside it and in the summary.
  await expect(page.getByText('pentru anul fiscal ales', { exact: false })).toBeVisible();
  await expect(year).toHaveAttribute('aria-invalid', 'true');
  const summary = page.getByRole('alert').filter({ hasText: 'Câteva câmpuri au nevoie de atenție' });
  await expect(summary.getByRole('link')).toHaveText(['O altă perioadă a entității are acum acest an. Alegeți alt an fiscal.']);
  await expect(page.getByLabel('Prima zi a perioadei', { exact: true })).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/periods\/new$/);
});

test('an archived entity is offered no new period, and S-14 says why — on its list and on the create address (task 187)', async ({
  page,
}) => {
  // FR-20 and §12.5.6's task-187 row: no *open a period* in the filter row or the empty state, the statement once under
  // the heading, and the form's place taken by it on an address a bookmark or a stale tab can still reach.
  await signedIn(page, 'archivedperiods');
  const organizationId = organizations[organizations.length - 1];
  const name = `${RUN_PREFIX} Atelierul`;
  const thisYear = new Date().getFullYear();
  const { entityId } = await seedOpenPeriod({ organizationId, name, fiscalYear: thisYear, archived: true });
  const notice = page.getByText('Această entitate este arhivată', { exact: false });

  await page.goto(`/entities/${entityId}/periods`);
  await expect(notice).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Deschideți o perioadă' })).toHaveCount(0);
  // Its period stays listed and opens, as FR-20 keeps everything an archived entity held.
  await expect(page.getByRole('link', { name: `Vedeți perioada ${thisYear}`, exact: true })).toHaveCount(1);

  await page.goto(`/entities/${entityId}/periods/new`);
  await expect(notice).toHaveCount(1);
  await expect(page.getByRole('combobox', { name: 'Anul fiscal' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Deschideți perioada' })).toHaveCount(0);
  const trail = page.getByRole('navigation', { name: 'Firimituri' });
  await expect(trail.locator('[aria-current="page"]')).toHaveText('Perioadă nouă');
  await page.getByRole('link', { name: 'Înapoi la perioadele de raportare' }).click();
  await page.waitForURL(`**/entities/${entityId}/periods`);
});

test('the create form keeps its section and its way back, and the picker offers classes before any typing', async ({
  page,
}) => {
  await signedIn(page, 'wayback');
  await page.goto('/entities');

  // 28 Sep 2026: the add action stands in the filter row, and the section stays current beneath the index.
  await page.getByRole('link', { name: 'Adăugați o entitate' }).click();
  await page.waitForURL('**/entities/new');
  const tier = page.getByRole('navigation', { name: 'Secțiunile organizației' });
  await expect(tier.getByRole('link', { name: 'Entități' })).toHaveAttribute('aria-current', 'page');
  await expect(tier.locator('[aria-current="page"]')).toHaveCount(1);

  // The classifier's first classes, read with the page — the api answers an empty query with them since that date.
  await page.getByLabel(/Activitățile entității/).focus();
  await expect(page.getByRole('option')).toHaveCount(10);
  await expect(page.getByRole('option').first()).toContainText('01.11');

  await page.getByRole('navigation', { name: 'Firimituri' }).getByRole('link', { name: 'Entități raportoare' }).click();
  await page.waitForURL(/\/entities$/);
});

test('the way back and the breadcrumb ask before leaving unsaved changes, and not otherwise', async ({ page }) => {
  // 28 Sep 2026, project owner: a go-back arrow before the title, and a question before the record's ways back lose work.
  await signedIn(page, 'leave');
  await page.goto('/entities/new');
  await page.getByRole('link', { name: 'Înapoi la entitățile raportoare' }).click();
  await page.waitForURL(/\/entities$/);

  await page.goto('/entities/new');
  await page.getByLabel('Denumirea entității').fill(`${RUN_PREFIX} Ciornă`);
  await page.getByRole('link', { name: 'Înapoi la entitățile raportoare' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('Plecați fără să salvați?');
  await question.getByRole('button', { name: 'Rămâneți pe pagină' }).click();
  await expect(page).toHaveURL(/\/entities\/new$/);
  await expect(page.getByLabel('Denumirea entității')).toHaveValue(`${RUN_PREFIX} Ciornă`);

  await page.getByRole('navigation', { name: 'Firimituri' }).getByRole('link', { name: 'Entități raportoare' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Plecați fără să salvați' }).click();
  await page.waitForURL(/\/entities$/);
  await expect(page.getByText(`${RUN_PREFIX} Ciornă`)).toHaveCount(0);
});

test('one press removes a site nobody has named yet', async ({ page }) => {
  // 29 Sep 2026, project owner: the press that took focus off the blank name showed its "required" message, the row
  // grew, and the removal moved out from under the pointer before the click completed — so it took two presses. Only a
  // real layout can show that, which is why this is a browser case.
  await signedIn(page, 'blankremove');
  await page.goto('/entities/new');
  await page.getByRole('button', { name: 'Adăugați un amplasament' }).click();
  await expect(page.getByLabel('Denumirea amplasamentului')).toBeFocused();

  await page.getByRole('button', { name: 'Ștergeți amplasamentul Amplasamentul 1' }).click();

  await expect(page.getByLabel('Denumirea amplasamentului')).toHaveCount(0);
  await expect(page.getByText('Scrieți denumirea amplasamentului')).toHaveCount(0);
});

test('sites and the reporting boundary are whole-collection saves (FR-19, UC-54)', async ({
  page,
}) => {
  await signedIn(page, 'boundary');
  await page.goto('/entities/new');

  await page.getByLabel('Denumirea entității').fill(`${RUN_PREFIX} Grup`);
  await page.getByRole('button', { name: 'Adăugați un amplasament' }).click();
  await page.getByLabel('Denumirea amplasamentului').fill('Depozit Strășeni');
  // A site whole (task 180.1): its postal code and coordinates, and the organization's own country already chosen. Scoped
  // to the site's own group — the registered address has a postal code of its own.
  const site = page.getByRole('group', { name: 'Depozit Strășeni' });
  await site.getByLabel('Codul poștal').fill('MD-3701');
  await site.getByLabel('Coordonatele').fill('47.0891, 28.3889');
  await page.getByRole('button', { name: 'Adăugați entitatea' }).click();
  await page.waitForURL(/\/entities\/[0-9a-f-]{36}$/);

  // Reloaded from the API, which is what says the collection was saved rather than held in a form.
  await page.reload();
  await expect(page.getByLabel('Denumirea amplasamentului')).toHaveValue('Depozit Strășeni');
  await expect(site.getByLabel('Codul poștal')).toHaveValue('MD-3701');
  await expect(site.getByLabel('Coordonatele')).toHaveValue('47.0891, 28.3889');

  // VSME asks the boundary question explicitly, so nothing answers it by default — and setting
  // `consolidated` with no subsidiary is the API's refusal to make, not the screen's to pre-empt.
  await page.getByLabel('Baza de consolidare').click();
  await page.getByRole('option', { name: /Consolidată/ }).click();
  await page.getByRole('button', { name: 'Salvați modificările' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  // With a subsidiary inside the boundary it saves — once the subsidiary's IDNO holds (task 215, FR-19's behaviour 8).
  // A published IDNO with its last digit mutated: the shape passes and only the check digit sees it, inline beside the
  // field and in the summary that links to it, worded for the subsidiary rather than the entity.
  await page.getByRole('button', { name: 'Adăugați o filială' }).click();
  await page.getByLabel('Denumirea filialei').fill('Lina Logistic SRL');
  const memberIdno = page.getByLabel('IDNO-ul filialei', { exact: true });
  await memberIdno.fill('1003600005149');
  await page.getByRole('button', { name: 'Salvați modificările' }).click();
  await expect(page.getByText('Ultima cifră a IDNO-ului filialei, cifra de control', { exact: false })).toHaveCount(2);
  await memberIdno.fill('1003600005148');
  await page.getByRole('button', { name: 'Salvați modificările' }).click();
  await expect(page.getByText('Entitatea a fost salvată')).toBeVisible();

  // **A second save of the record keeps what the first stored** (task 180.1): every save used to send a site without
  // its country and coordinates, and the api, replacing the row whole, cleared them.
  await page.reload();
  await expect(site.getByLabel('Coordonatele')).toHaveValue('47.0891, 28.3889');
  await expect(site.getByRole('combobox', { name: 'Țara' })).toHaveText(/Republica Moldova/u);
});

test('archiving states its consequence, and the entity leaves active selection (FR-20)', async ({
  page,
}) => {
  await signedIn(page, 'archive');
  await page.goto('/entities/new');
  await page.getByLabel('Denumirea entității').fill(`${RUN_PREFIX} Veche`);
  await page.getByRole('button', { name: 'Adăugați entitatea' }).click();
  await page.waitForURL(/\/entities\/[0-9a-f-]{36}$/);

  await page.getByRole('button', { name: 'Arhivați entitatea', exact: true }).click();

  // §6.14 and UX-70: the dialogue names the object and what stops; UX-69's reassurance names what
  // survives, which for FR-20 is the whole reason archiving exists rather than deletion.
  await expect(page.getByRole('alertdialog')).toContainText(`${RUN_PREFIX} Veche`);
  await expect(page.getByRole('alertdialog')).toContainText('rămân disponibile');
  // Scoped to the dialogue rather than `.last()`. The two buttons legitimately share a name —
  // UX-70 wants the confirmation to restate the action rather than say "OK" — so the ambiguity is
  // the design, and naming WHERE the control is resolves it without loosening the locator.
  await page.getByRole('alertdialog').getByRole('button', { name: 'Arhivați entitatea' }).click();

  await page.waitForURL('**/entities');
  // Still listed — FR-20 removes it from active *selection*, and it stays readable deliberately.
  // `Filtrați după stare`, not `Starea`: the filter and the table's column header used to share a
  // name, so both this locator and a screen reader met two controls called the same thing. The
  // catalogue changed rather than the locator — a duplicate accessible name is the defect, and a
  // `.first()` here would have been its only record.
  await page.getByLabel('Filtrați după stare').click();
  await page.getByRole('option', { name: 'Doar arhivate' }).click();
  await page.getByRole('link', { name: `Deschideți entitatea ${RUN_PREFIX} Veche`, exact: true }).click();

  // And its master data is frozen: UX-13 requires the read-only state to name its cause.
  await expect(page.getByText('Entitate arhivată')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvați modificările' })).toHaveCount(0);
});

test('the filter lives in the address, and its empty state is not the first-use one', async ({
  page,
}) => {
  await signedIn(page, 'filter');
  await page.goto('/entities/new');
  await page.getByLabel('Denumirea entității').fill(`${RUN_PREFIX} Activă`);
  await page.getByRole('button', { name: 'Adăugați entitatea' }).click();
  await page.waitForURL(/\/entities\/[0-9a-f-]{36}$/);

  await page.goto('/entities?standing=archived');
  // Rows exist and none matched — §4.6 needs this apart from "you have no entities", because the
  // remedy is different: clear the filter, not create your first object.
  await expect(page.getByText('Nicio entitate nu corespunde filtrului')).toBeVisible();
  await page.getByRole('button', { name: 'Ștergeți filtrul' }).click();
  await expect(page.getByRole('link', { name: `Deschideți entitatea ${RUN_PREFIX} Activă`, exact: true })).toBeVisible();
});

/**
 * What a report prints, on the company (task 177, which moved it here from S-15): the registered address and the
 * contact printed on the report's cover, stated on the create form and read back after a reload — the API's answer,
 * not what the form held.
 */
test('the registered address and the report contact are the company’s, and survive a reload', async ({ page }) => {
  await signedIn(page, 'report-facts');
  await page.goto('/entities/new');
  await page.getByLabel('Denumirea entității').fill(`${RUN_PREFIX} Adresă`);

  await page.getByLabel('Strada și numărul').fill('str. Ștefan cel Mare 1');
  // Exact, because a site row's locality is labelled apart and a substring would reach for it.
  await page.getByLabel('Localitatea', { exact: true }).fill('Chișinău');
  await page.getByLabel('Numele persoanei de contact').fill('Ana Rusu');
  await page.getByLabel('E-mailul persoanei de contact').fill(`raport-${RUN_PREFIX}@example.md`);
  await page.getByRole('button', { name: 'Adăugați entitatea' }).click();
  await page.waitForURL(/\/entities\/[0-9a-f-]{36}$/);

  await page.reload();
  await expect(page.getByLabel('Strada și numărul')).toHaveValue('str. Ștefan cel Mare 1');
  await expect(page.getByLabel('Localitatea', { exact: true })).toHaveValue('Chișinău');
  await expect(page.getByLabel('Numele persoanei de contact')).toHaveValue('Ana Rusu');
  await expect(page.getByLabel('E-mailul persoanei de contact')).toHaveValue(`raport-${RUN_PREFIX}@example.md`);
});

/**
 * FR-16 on the entity (task 175, which moved it here from S-15): `@easyesg/validation` refuses a malformed identifier
 * inline and the API re-validates the same value with the same functions (§9.8) — so what this proves is not that a
 * regex works but that one implementation serves both. Shape and check digits are two verdicts with two resolutions,
 * retype it versus check you copied the right one, which a single boolean would collapse.
 */
test('an identifier is refused with a sentence that says which half is wrong, and the IDNO reaches the list', async ({
  page,
}) => {
  await signedIn(page, 'identifiers');
  await page.goto('/entities/new');
  await page.getByLabel('Denumirea entității').fill(`${RUN_PREFIX} Identificatori`);

  const lei = page.getByLabel('Identificator de entitate juridică (LEI)', { exact: false });
  await page.getByLabel('IDNO').fill('123');
  await lei.fill('NOT-A-LEI');
  await page.getByRole('button', { name: 'Adăugați entitatea' }).click();
  // Twice each: inline beside the field, and in the summary that links to it (UX-111).
  await expect(page.getByText('IDNO-ul nu are 13 cifre', { exact: false })).toHaveCount(2);
  await expect(page.getByText('Codul LEI nu are 20 de caractere', { exact: false })).toHaveCount(2);

  // The right shape for each, with check digits that disagree: twenty characters for the LEI, and for the IDNO a
  // published number with its last digit mutated (task 188) — the shape passes and only the check sees them.
  await page.getByLabel('IDNO').fill('1003600005149');
  await lei.fill('7LTWFZYICNSX8D621K00');
  await page.getByRole('button', { name: 'Adăugați entitatea' }).click();
  await expect(page.getByText('Ultima cifră a IDNO-ului, cifra de control', { exact: false })).toHaveCount(2);
  await expect(page.getByText('Cifrele de control ale codului LEI', { exact: false })).toHaveCount(2);

  // A published LEI and a published IDNO, so neither check's fixture is a value this suite produced.
  await page.getByLabel('IDNO').fill('1003600005148');
  await lei.fill('7ltwfzyicnsx8d621k86');
  await page.getByRole('button', { name: 'Adăugați entitatea' }).click();
  await page.waitForURL(/\/entities\/[0-9a-f-]{36}$/);
  // Stored in its canonical form, so the record re-seeded from the answer is not dirty.
  await expect(lei).toHaveValue('7LTWFZYICNSX8D621K86');

  await page.goto('/entities');
  const row = page.getByRole('row').filter({ hasText: `${RUN_PREFIX} Identificatori` });
  await expect(row).toContainText('1003600005148');
});

test('the screen is live in all three locales', async ({ page }) => {
  await signedIn(page, 'locales');

  await page.goto('/entities');
  await expect(page.getByRole('heading', { name: 'Entități raportoare', level: 1 })).toBeVisible();

  await page.goto('/en/entities');
  await expect(page.getByRole('heading', { name: 'Reporting entities', level: 1 })).toBeVisible();
  // The LEI label carries its expansion in every locale and is never the bare abbreviation (design_spec S-13's LEI
  // rule, S-15's until task 175) — to a Moldovan reader `LEI` reads as the currency.
  await page.goto('/en/entities/new');
  await expect(page.getByLabel('Legal Entity Identifier (LEI)', { exact: false })).toBeVisible();

  await page.goto('/ru/entities');
  await expect(
    page.getByRole('heading', { name: 'Отчитывающиеся организации', level: 1 }),
  ).toBeVisible();
  await page.goto('/ru/entities/new');
  await expect(page.getByLabel('Идентификатор юридического лица (LEI)', { exact: false })).toBeVisible();
});
