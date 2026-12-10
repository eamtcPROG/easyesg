import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '../support/test';
import { STACK_ORIGIN } from '../stack';
import { settleAnimations } from '../web/support/animations';
import {
  cleanupAccounts,
  cleanupNotifications,
  cleanupOrganizations,
  grantMembership,
  seedReport,
  verificationTokenFor,
  type ReportPins,
} from '../web/support/db';
import { untilHydrated } from '../web/support/hydration';
import { restoreSchedule, snapshotSchedule, type ScheduleSnapshot } from './support/configuration-schedule';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import {
  allowMoves,
  deleteRuns,
  foundOrganization,
  placeCandidate,
  refuseMoveOf,
  removeCandidate,
  runIdOf,
  taxonomyPinsOf,
  unregisterVersion,
} from './support/taxonomy';
import { currentTotpCode } from './support/totp';

/**
 * A-04 and S-49 against the built bundles and the real api and worker (task 263; UC-75 … UC-79; FR-65 … FR-70). A
 * Platform Administrator registers a candidate version the release commits — a fixture the suite places under
 * `config/taxonomy-candidates/` and removes — schedules an adoption and publishes the pair's mapping, and A-08's log
 * holds the registration and the adoption as two rows (182/52). A compatible run then moves an organization's two
 * reports, one of which the database refuses to move, is retried for that one alone and reverted; and a breaking run
 * holds each report for its Organization Administrator, who keeps one and puts the other back on S-49 in the tenant app,
 * which a platform revert then leaves as decided. Axe runs on A-04, the start's blast radius, the run's revert, and both
 * of S-49's states.
 *
 * **What it needs and does not create**: the two registered versions, their templates and their mapping, which the
 * test stack's `config:seed` publishes. **What it changes, it puts back**: the adoption schedule and the mapping as
 * found, the candidate unregistered and its directory removed, its runs and organizations deleted. A run moves every
 * report on the older version the store holds, so each count is read from this run's organizations' rows.
 */
test.describe.configure({ mode: 'serial' });

const RUN_PREFIX = `e2e-taxonomy-${process.pid}-${Date.now()}`;
/**
 * One Platform Administrator per journey: a TOTP code is spent once per step, and two journeys signing in within the
 * same thirty seconds would have the second refused as a replay.
 */
const OPERATORS = {
  register: `${RUN_PREFIX}-pa-register@easyesg.md`,
  run: `${RUN_PREFIX}-pa-run@easyesg.md`,
  breaking: `${RUN_PREFIX}-pa-breaking@easyesg.md`,
} as const;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** A version EFRAG will never publish, sorting before both registered ones so A-04's open pair stays theirs. */
const CANDIDATE = '2000-01-01';
const FROM = '2026-02-01';
const TO = '2026-05-01';
const FROM_PINS: ReportPins = { taxonomyVersion: FROM, templateVersion: '1.2.0' };
/** Always a day to come, as an adoption must be. */
const ADOPTION_DAY = `${new Date().getUTCFullYear() + 50}-01-01`;
const START = `Mutați rapoartele de la ${FROM} la ${TO}`;

const SLOTS = [
  { kind: 'reporting_taxonomy', scope: 'vsme' },
  { kind: 'vsme_taxonomy_mapping', scope: `${FROM}_${TO}` },
] as const;

let schedules: ScheduleSnapshot[] = [];
let candidate: { readonly madeRoot: boolean } | undefined;
const organizations: string[] = [];
const runIds: string[] = [];

test.beforeAll(async () => {
  schedules = await Promise.all(SLOTS.map((slot) => snapshotSchedule(slot)));
  candidate = placeCandidate({ version: CANDIDATE, from: TO });
  for (const email of Object.values(OPERATORS)) {
    provisionOperator({ email, password: PASSWORD, totpSecret: TOTP_SECRET, role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR });
  }
});

test.afterAll(async () => {
  await allowMoves();
  // A run left moving would put a report back after its organization is gone; the runs go first, then what they moved.
  await deleteRuns(runIds);
  for (const schedule of schedules) await restoreSchedule(schedule);
  await unregisterVersion(CANDIDATE);
  if (candidate !== undefined) removeCandidate({ version: CANDIDATE, madeRoot: candidate.madeRoot });
  await cleanupNotifications(organizations);
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
  await cleanupOperators(RUN_PREFIX);
});

const expectNoAxeViolations = async (page: Page) => {
  await settleAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);
};

/** UC-68 through A-01's two steps, then A-04 from the navigation. */
async function openTaxonomy(page: Page, operator: string): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(operator);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuați' }).click();
  await page.getByLabel('Cod de verificare').fill(currentTotpCode(TOTP_SECRET));
  await page.getByRole('button', { name: 'Continuați în consolă' }).click();
  await page.waitForURL('**/organizations');
  await page
    .getByRole('navigation', { name: 'Secțiunile consolei' })
    .getByRole('link', { name: 'Versiuni ale taxonomiei' })
    .click();
  await page.waitForURL('**/taxonomy');
  await expect(page.getByRole('heading', { level: 1, name: 'Versiuni ale taxonomiei' })).toBeVisible();
}

/** The open pair's run started from A-04 over its blast radius; answers the run's page once the start returns. */
async function startRun(page: Page, lands: string): Promise<void> {
  await page.getByRole('region', { name: 'Mutări ale rapoartelor' }).getByRole('button', { name: START }).click();
  const dialog = page.getByRole('dialog', { name: `${START}?` });
  await expect(dialog).toContainText(lands);
  await expect(dialog.getByRole('combobox', { name: 'Șablonul EFRAG al noii versiuni' })).toContainText('1.3.0');
  await expectNoAxeViolations(page);
  await dialog.getByRole('button', { name: /^Mutați (un raport|\d+ (de )?rapoarte)$/u }).click();
  await page.waitForURL(/\/taxonomy\/runs\/[0-9a-f-]{36}$/u);
  runIds.push(runIdOf(page.url()));
}

/** The run's revert, confirmed through its consequence dialogue. */
async function revertRun(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Anulați mutarea', exact: true }).click();
  const confirmation = page.getByRole('alertdialog', { name: 'Anulați această mutare?' });
  await expect(confirmation).toContainText('Un raport pe care organizația lui l-a păstrat rămâne pe noua versiune');
  await expectNoAxeViolations(page);
  await confirmation.getByRole('button', { name: 'Anulați mutarea' }).click();
  await expect(page.getByText('Mutarea a fost anulată', { exact: true })).toBeVisible();
}

/** The published mapping's revision, as the editor's line states it. */
/**
 * A run's row read again until it shows what the worker did after the operator's click. The run page polls only while
 * reports are pending (`runIsMoving`), and a retry or a revert is carried out by the worker after the api answers —
 * the failed or moved rows stay as they were meanwhile, so the page stops before the worker's answer lands and shows
 * it only when read again (task 264 records it as A-04's to fix).
 */
async function reloadUntil(page: Page, row: Locator, text: string): Promise<void> {
  await expect(async () => {
    await page.reload();
    await expect(row).toContainText(text, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

async function mappingRevision(page: Page): Promise<number> {
  const line = page.getByRole('region', { name: 'Corespondența dintre două versiuni' }).getByText(/^Corespondența în vigoare, revizia \d+\.$/u);
  return Number.parseInt(/\d+/u.exec((await line.textContent()) ?? '')?.[0] ?? '', 10);
}

async function publishMapping(page: Page, determination: 'Compatibilă' | 'Incompatibilă'): Promise<void> {
  const mapping = page.getByRole('region', { name: 'Corespondența dintre două versiuni' });
  const before = await mappingRevision(page);
  await mapping.getByRole('radio', { name: new RegExp(`^${determination}`, 'u') }).check();
  await mapping.getByRole('button', { name: 'Publicați corespondența' }).click();
  await expect(mapping.getByText(`Corespondența în vigoare, revizia ${before + 1}.`, { exact: true })).toBeVisible();
}

test('a committed candidate is registered, an adoption scheduled and the mapping published — the log keeps the registration apart from the adoption', async ({
  page,
}) => {
  // DIAGNOSTIC (10 Dec 2026), removed once CI's cause is known: CI's click completes and no request leaves. Installed
  // before the page loads, so nothing runs between the date's fill and the click — a check there let the click through.
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __adoptionEvents: string[] }).__adoptionEvents = seen;
    const describe = (target: EventTarget | null) =>
      target instanceof Element ? `${target.tagName.toLowerCase()}${target.id ? `#${target.id}` : ''}[${(target.textContent ?? '').slice(0, 24)}]` : target === window ? 'window' : 'document';
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'submit', 'focusin', 'focusout']) {
      document.addEventListener(type, (event) => seen.push(`${Math.round(event.timeStamp)} ${type}> ${describe(event.target)}`), true);
      window.addEventListener(type, (event) => seen.push(`${Math.round(event.timeStamp)} ${type}< prevented=${event.defaultPrevented}`));
    }
  });
  await openTaxonomy(page, OPERATORS.register);

  // UC-75: the release's candidate, registered with one press — and registering adopts nothing.
  const versions = page.getByRole('region', { name: 'Versiuni înregistrate' });
  await expect(versions.getByText(`Versiunea ${CANDIDATE}, livrată și neînregistrată`, { exact: true })).toBeVisible();
  await versions.getByRole('button', { name: 'Înregistrați' }).click();
  await expect(versions.getByRole('row').filter({ hasText: CANDIDATE })).toHaveCount(1);
  await expect(versions.getByText('Actualizarea nu livrează nicio versiune neînregistrată.', { exact: true })).toBeVisible();
  const schedule = page.getByRole('table', { name: 'Ce versiune folosește o perioadă după ziua în care începe' });
  await expect(schedule.getByRole('row').filter({ hasText: CANDIDATE })).toHaveCount(0);

  // FR-66: the newest version adopted from a day to come, which closes the open window the day before.
  const adoption = page.getByRole('region', { name: 'Adoptare' });
  await adoption.getByRole('combobox', { name: 'Versiunea de adoptat' }).click();
  await page.getByRole('option', { name: TO, exact: true }).click();
  await adoption.getByRole('combobox', { name: 'Șablonul EFRAG' }).click();
  await page.getByRole('option', { name: '1.3.0', exact: true }).click();
  await adoption.getByLabel('Ziua de la care se adoptă').fill(ADOPTION_DAY);
  // The api's answer, said by the failure: CI alone has failed this step since 4 Dec 2026 with no refusal on screen and
  // the schedule unchanged, so what the adoption was answered is the one fact the page could not show.
  const adopted = page.waitForResponse(
    (response) => response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/v1/admin/taxonomy/adoption',
    { timeout: 10_000 },
  );
  await adoption.getByRole('button', { name: 'Adoptați versiunea' }).click();
  const answer = await adopted.catch(async (error: unknown) => {
    const state = await page.evaluate(() => ({
      events: (window as unknown as { __adoptionEvents: string[] }).__adoptionEvents.slice(-60),
      focused: document.activeElement?.outerHTML.slice(0, 160),
      fields: [...document.querySelectorAll('section[aria-labelledby="taxonomy-adoption"] select, section[aria-labelledby="taxonomy-adoption"] input')].map(
        (field) => `${(field as HTMLInputElement).name || field.tagName}=${(field as HTMLInputElement).value}`,
      ),
    }));
    throw new Error(
      `no adoption request left the page: ${JSON.stringify(state)}\n${await adoption.ariaSnapshot()}\n` +
        `versions: ${await page.getByRole('region', { name: 'Versiuni înregistrate' }).ariaSnapshot()}`,
      { cause: error },
    );
  });
  expect(answer.ok(), `the adoption was answered ${answer.status()}: ${await answer.text()}`).toBe(true);
  await expect(schedule.getByRole('row').filter({ hasText: ADOPTION_DAY }).filter({ hasText: 'În continuare' })).toHaveCount(1);

  // FR-67: the pair's mapping published against the revision read.
  await publishMapping(page, 'Compatibilă');
  await expectNoAxeViolations(page);

  // 182/52: a rollout is two actions on A-08's log — the registration and the adoption — beside the mapping's.
  await page
    .getByRole('navigation', { name: 'Secțiunile consolei' })
    .getByRole('link', { name: 'Conturi de administrator' })
    .click();
  await page.waitForURL('**/accounts');
  const log = page.getByRole('table', { name: 'Intrările jurnalului de sistem, cele mai noi primele' });
  for (const action of [
    'A înregistrat o versiune a taxonomiei',
    'A schimbat data de adoptare a unei versiuni',
    'A publicat corespondența dintre două versiuni',
  ]) {
    await expect(log.getByRole('row').filter({ hasText: action }).filter({ hasText: OPERATORS.register })).toHaveCount(1);
  }
});

test('a run moves an organization’s reports, the one that failed is retried alone, and the run is reverted', async ({ page }) => {
  const name = `${RUN_PREFIX}-Mutare`;
  const organizationId = await foundOrganization(name);
  organizations.push(organizationId);
  const refused = await seedReport({ organizationId, name: `${RUN_PREFIX}-Moara`, fiscalYear: 2025, pins: FROM_PINS });
  const moved = await seedReport({ organizationId, name: `${RUN_PREFIX}-Brutăria`, fiscalYear: 2025, pins: FROM_PINS });
  await refuseMoveOf(refused);

  await openTaxonomy(page, OPERATORS.run);
  await startRun(page, 'Direct pe noua versiune: perechea este compatibilă.');

  // The worker moves one and records the other failed; the page polls while it moves and stops once it is done.
  const ours = page.getByRole('table', { name: 'Mutarea pe organizații' }).getByRole('row').filter({ hasText: name });
  await expect(ours).toContainText('Mutate: 1', { timeout: 30_000 });
  await expect(ours).toContainText('Eșuate: 1');
  expect(await taxonomyPinsOf({ organizationId, reportIds: [refused, moved] })).toEqual([FROM, TO]);

  // The retry acts on the failed report alone, once whatever refused it is gone.
  await allowMoves();
  await page.getByRole('button', { name: 'Reîncercați raportul eșuat' }).click();
  await reloadUntil(page, ours, 'Mutate: 2');
  await expect(ours).not.toContainText('Eșuate');
  expect(await taxonomyPinsOf({ organizationId, reportIds: [refused, moved] })).toEqual([TO, TO]);

  await revertRun(page);
  await reloadUntil(page, ours, 'Anulate: 2');
  expect(await taxonomyPinsOf({ organizationId, reportIds: [refused, moved] })).toEqual([FROM, FROM]);

  await page
    .getByRole('navigation', { name: 'Secțiunile consolei' })
    .getByRole('link', { name: 'Conturi de administrator' })
    .click();
  const log = page.getByRole('table', { name: 'Intrările jurnalului de sistem, cele mai noi primele' });
  for (const action of [
    'A pornit mutarea rapoartelor la o versiune nouă',
    'A repornit rapoartele eșuate ale unei mutări',
    'A anulat mutarea rapoartelor',
  ]) {
    await expect(log.getByRole('row').filter({ hasText: action }).filter({ hasText: OPERATORS.run })).toHaveCount(1);
  }
});

test('a breaking pair holds each report for its administrator, who keeps one and puts the other back on S-49', async ({
  page,
  browser,
}) => {
  // The Organization Administrator, in the tenant app: registered, made their organization's administrator, signed in.
  const tenant = await browser.newContext({ baseURL: STACK_ORIGIN.WEB, locale: 'ro' });
  const member = await tenant.newPage();
  const email = `${RUN_PREFIX}-oa@example.md`;
  await member.goto('/register');
  await member.getByLabel('Prenume').fill('Ana');
  await member.getByLabel('Nume de familie').fill('Rusu');
  await member.getByLabel('E-mail de serviciu').fill(email);
  await member.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await member.getByRole('checkbox', { name: /Am citit și accept/u }).check();
  await member.getByRole('button', { name: 'Creați contul' }).click();
  await member.waitForURL('**/verify');
  await member.goto(`/verify?token=${await verificationTokenFor(email)}`);
  await member.getByRole('button', { name: 'Confirmați adresa' }).click();
  const name = `${RUN_PREFIX}-Decizie`;
  const organizationId = await grantMembership({ email, organizationName: name });
  organizations.push(organizationId);
  const kept = await seedReport({ organizationId, name: `${RUN_PREFIX}-Livada`, fiscalYear: 2025, pins: FROM_PINS });
  const putBack = await seedReport({ organizationId, name: `${RUN_PREFIX}-Stupina`, fiscalYear: 2025, pins: FROM_PINS });
  // Left undecided, so the revert has something in this organization to put back — what the journey waits on before
  // reading that the kept report stayed where its administrator left it.
  const undecided = await seedReport({ organizationId, name: `${RUN_PREFIX}-Prisaca`, fiscalYear: 2024, pins: FROM_PINS });
  await member.goto('/sign-in');
  await member.getByLabel('Adresa de e-mail').fill(email);
  await member.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await member.getByRole('button', { name: 'Intrați în cont' }).click();
  await member.waitForURL('**/home');

  // The operator declares the pair breaking and starts the run: each report lands awaiting its administrator.
  await openTaxonomy(page, OPERATORS.breaking);
  await publishMapping(page, 'Incompatibilă');
  await startRun(page, 'Așteaptă decizia administratorului fiecărei organizații: perechea este incompatibilă.');
  const ours = page.getByRole('table', { name: 'Mutarea pe organizații' }).getByRole('row').filter({ hasText: name });
  await expect(ours).toContainText('Așteaptă decizia: 3', { timeout: 30_000 });

  // S-49: the first kept on the new version.
  await member.goto(`/reports/${kept}/migration`);
  await expect(member.getByRole('heading', { level: 1, name: 'Raportul a fost mutat la o nouă versiune a standardului' })).toBeVisible();
  await expect(member.getByText(`folosea versiunea ${FROM} a standardului VSME`)).toBeVisible();
  await expectNoAxeViolations(member);
  const keep = member.getByRole('button', { name: 'Păstrați noua versiune' });
  await untilHydrated(keep);
  await keep.click();
  await expect(member.getByText('Raportul rămâne pe noua versiune', { exact: true })).toBeVisible();

  // …and the second put back, through the dialogue that says what is discarded.
  await member.goto(`/reports/${putBack}/migration`);
  const back = member.getByRole('button', { name: 'Readuceți raportul cum era' });
  await untilHydrated(back);
  await back.click();
  const confirmation = member.getByRole('alertdialog', { name: 'Readuceți raportul la versiunea anterioară?' });
  await expect(confirmation).toContainText('Tot ce s-a introdus în raport de atunci se pierde.');
  await expectNoAxeViolations(member);
  await confirmation.getByRole('button', { name: 'Readuceți raportul' }).click();
  await expect(member.getByText('Raportul a fost readus cum era', { exact: true })).toBeVisible();
  await expectNoAxeViolations(member);
  expect(await taxonomyPinsOf({ organizationId, reportIds: [kept, putBack, undecided] })).toEqual([TO, FROM, TO]);

  // The run reads both decisions, and a platform revert leaves the kept report as its organization decided.
  await page.reload();
  await expect(ours).toContainText('Păstrate de organizație: 1');
  await expect(ours).toContainText('Readuse de organizație: 1');
  await revertRun(page);
  await reloadUntil(page, ours, 'Anulate: 1');
  expect(await taxonomyPinsOf({ organizationId, reportIds: [kept, putBack, undecided] })).toEqual([TO, FROM, FROM]);
  await tenant.close();
});
