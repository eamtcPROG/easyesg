import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '../support/test';
import { settleAnimations } from '../web/support/animations';
import { restoreSchedule, snapshotSchedule, type ScheduleSnapshot } from './support/configuration-schedule';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { openSystemLog, openView } from './support/system-log';
import { currentTotpCode } from './support/totp';

/**
 * A-05 against the built console and the real api (task 295; UC-80 … UC-82; FR-71 … FR-74): a Platform Administrator
 * changes each of the three sets in its table, with no JSON typed — Moldova's emission factors as the next year's
 * revision, saved as a draft, found again after a reload and published; the applicability thresholds, where a colleague's
 * draft in between is refused rather than overwritten, published and taken back beside a draft; and the verification
 * rules, where a rule lacking what it needs holds the publication back at its fields. A-08's log holds each act. The api
 * suites prove what is refused and what a publication does to the schedule; this proves the tables send what they show,
 * and that each change is confirmed over how many it reaches (task 296) — the thresholds' number counted by the worker
 * this suite starts, the others' in the request.
 *
 * **What it needs and does not create**: the three sets, which the test stack's `config:seed` publishes. Each is put
 * back as it was found, and so is what the worker wrote from one of them.
 */
const RUN_PREFIX = `e2e-rules-${process.pid}-${Date.now()}`;
const OPERATOR = `${RUN_PREFIX}-pa@easyesg.md`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const SETS = [
  { kind: 'emission_factor_set', scope: 'md' },
  { kind: 'disclosure_applicability', scope: 'vsme' },
  { kind: 'validation_rule_set', scope: 'vsme' },
] as const;

/**
 * What the worker writes from the factor set this journey publishes (task 266): S-32's energy worksheet. Putting the set
 * back by its rows announces nothing, so the worksheet is put back the same way, after it — or the next suite downloads
 * one computed from factors no longer in force.
 */
const WRITTEN_FROM_THEM = { kind: 'help_download', scope: 'energy-worksheet' } as const;

let schedules: ScheduleSnapshot[] = [];

test.beforeAll(async () => {
  schedules = await Promise.all([...SETS, WRITTEN_FROM_THEM].map((slot) => snapshotSchedule(slot)));
  provisionOperator({ email: OPERATOR, password: PASSWORD, totpSecret: TOTP_SECRET, role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR });
});

test.afterAll(async () => {
  for (const schedule of schedules) await restoreSchedule(schedule);
  await cleanupOperators(RUN_PREFIX);
});

/** The row of a table by what it is of: its heading, which is what a reader hears it named by. */
const rowOf = (page: Page, name: RegExp): Locator =>
  page.getByRole('row').filter({ has: page.getByRole('rowheader', { name }) });

const publishButton = (page: Page) => page.getByRole('button', { name: /^Publicați revizia \d+$/u });

/** What the dialogue says once it knows: how many, or that it is none. */
const REACHED = /Schimbarea ajunge la .+ raport|Acum nu ajunge la niciun raport deschis/u;

/** Presses *Publicați*, reads how many it reaches, and confirms; `within` looks at the question first. */
async function publish(page: Page, within?: (question: Locator) => Promise<void>): Promise<void> {
  await publishButton(page).click();
  const question = page.getByRole('alertdialog');
  await expect(question.getByRole('status')).toHaveText(REACHED, { timeout: 30_000 });
  await within?.(question);
  await publishButton(page).click();
  await expect(question).toHaveCount(0);
}

/** The number the next publication takes, read off the button that makes it. */
const nextRevision = async (page: Page): Promise<number> =>
  Number.parseInt(/(\d+)$/u.exec((await publishButton(page).textContent()) ?? '')?.[1] ?? '', 10);

async function signIn(page: Page): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(OPERATOR);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuați' }).click();
  await page.getByLabel('Cod de verificare').fill(currentTotpCode(TOTP_SECRET));
  await page.getByRole('button', { name: 'Continuați în consolă' }).click();
  await page.waitForURL('**/organizations');
}

test('each set is changed in its table, saved, published and taken back, and the log names each act', async ({ page }) => {
  await signIn(page);
  await page.getByRole('navigation', { name: 'Secțiunile consolei' }).getByRole('link', { name: 'Factori și reguli' }).click();
  await page.waitForURL('**/rules');
  await expect(page.getByRole('heading', { level: 1, name: 'Factori și reguli' })).toBeVisible();

  await test.step('the next year’s factors: a draft, found again after a reload, and published', async () => {
    await page.getByRole('button', { name: /^Începeți revizia \d+$/u }).click();
    const revision = await nextRevision(page);
    const factor = page.getByRole('textbox', { name: 'Factorul de emisie pentru Electricitate din rețea, în tone CO₂e pe MWh' });
    const before = await factor.inputValue();
    await factor.fill('0,581');
    const grid = rowOf(page, /^Electricitate din rețea/u);
    await expect(grid).toContainText('Schimbat în ciornă');
    await expect(grid).toContainText(`era ${before}`);
    // Counted on the draft's card and at the foot, beside the acts.
    await expect(page.getByText('1 factor schimbat', { exact: false })).toHaveCount(2);
    await expectNoAxeViolations(page);

    // Leaving with it unsaved is asked about, and staying keeps it.
    await page.getByRole('navigation', { name: 'Părțile paginii' }).getByRole('link', { name: 'Praguri de aplicabilitate' }).click();
    await page.getByRole('button', { name: 'Rămâneți pe pagină' }).click();
    await expect(factor).toHaveValue('0,581');

    await page.getByRole('button', { name: 'Salvați ciorna' }).click();
    await expect(page.getByText(`Ciorna reviziei ${revision} a fost salvată`)).toBeVisible();
    await page.reload();
    await expect(factor).toHaveValue('0,581');

    // Pressed straight from a number that cannot be read, the act still answers: leaving the field draws its sentence,
    // and the button must not move from under the press.
    const coal = page.getByRole('textbox', { name: /^Factorul de emisie pentru Cărbune/u });
    const coalBefore = await coal.inputValue();
    await coal.fill('1.700');
    await publishButton(page).click();
    await expect(page.getByRole('alert')).toContainText('Cărbune');
    await coal.fill(coalBefore);

    // A revision with no label is held back at the field, and goes once it has one.
    await publishButton(page).click();
    await expect(page.getByRole('alert')).toContainText('Eticheta lipsește');
    await page.getByRole('alert').getByRole('link').click();
    await expect(page.getByRole('textbox', { name: 'Eticheta' })).toBeFocused();
    await page.keyboard.type('2027.1');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await publish(page, async (question) => {
      await expect(question).toContainText('Calculele făcute deja păstrează factorii după care au fost făcute');
      await expectNoAxeViolations(page);
    });
    await expect(page.getByText(`Revizia ${revision} a fost publicată`)).toBeVisible();
    // It applies to the periods after the seeded set's, which ends as 2027 begins, and until a revision ends it.
    const card = page.getByRole('radio', { name: new RegExp(`^Revizia ${revision} · 2027\\.1`, 'u') });
    await expect(card).toBeChecked();
    await expect(card).toHaveAccessibleDescription(/^Pentru perioadele care încep de la 1 ianuarie 2027(?! până)/u);
    await expect(factor).toHaveCount(0);
    await expect(rowOf(page, /^Electricitate din rețea/u)).toContainText('0,581');
  });

  await test.step('a threshold: a colleague’s draft in between, a limit published, and taken back beside a draft', async () => {
    await openView(page, 'Praguri de aplicabilitate');
    const limit = page.getByRole('textbox', { name: 'Pragul pentru Rata de fluctuație a personalului' });
    const before = await limit.inputValue();
    const revision = await nextRevision(page);
    await expect(publishButton(page)).toBeDisabled();
    await limit.fill('60');

    // Leaving the screen, or the page itself, with it unsaved is asked about; staying keeps it.
    await page.getByRole('navigation', { name: 'Secțiunile consolei' }).getByRole('link', { name: 'Organizații' }).click();
    await page.getByRole('button', { name: 'Rămâneți pe pagină' }).click();
    await expect(limit).toHaveValue('60');
    const asked = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const leaving = await asked;
    expect(leaving.type()).toBe('beforeunload');
    await leaving.dismiss();
    await expect(limit).toHaveValue('60');

    // Somebody else saves a draft meanwhile: this one is refused, what was typed stays, and undoing it shows theirs.
    const colleague = await page.context().newPage();
    await colleague.goto('/rules?view=thresholds');
    await colleague.getByRole('textbox', { name: 'Pragul pentru Rata de fluctuație a personalului' }).fill('55');
    await colleague.getByRole('button', { name: 'Salvați ciorna' }).click();
    await expect(colleague.getByText(`Ciorna reviziei ${revision} a fost salvată`)).toBeVisible();
    await colleague.close();
    await page.getByRole('button', { name: 'Salvați ciorna' }).click();
    await expect(page.getByRole('alert')).toContainText('Un coleg a publicat sau a salvat o schimbare');
    await expect(limit).toHaveValue('60');
    await page.getByRole('button', { name: 'Anulați schimbările' }).click();
    await expect(limit).toHaveValue('55');

    await limit.fill('60');
    await page.getByRole('button', { name: 'Detaliile pentru Cantitatea totală de apă prelevată de la toate amplasamentele' }).click();
    await expect(page.getByRole('group', { name: 'Secțiunile NACE care cer aceste întrebări' }).getByRole('checkbox')).toHaveCount(22);
    await expectNoAxeViolations(page);
    // Asked and left: nothing is published, and what was typed stays.
    await publishButton(page).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Înapoi la editare' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(limit).toHaveValue('60');
    await publish(page);
    await expect(page.getByText(`Revizia ${revision} a fost publicată`)).toBeVisible();
    await expect(limit).toHaveValue('60');

    // A mistake in force is taken back whatever draft is waiting, and the draft stays.
    await limit.fill('65');
    await page.getByRole('button', { name: 'Salvați ciorna' }).click();
    await expect(page.getByText(`Ciorna reviziei ${revision + 1} a fost salvată`)).toBeVisible();
    await page.getByRole('button', { name: /^Reveniți la revizia \d+$/u }).click();
    const question = page.getByRole('alertdialog');
    await expect(question).toContainText(`Revizia ${revision} nu se șterge`);
    await expect(question).toContainText('Ciorna salvată rămâne.');
    await expect(question.getByRole('status')).toHaveText(REACHED, { timeout: 30_000 });
    await question.getByRole('button', { name: /^Reveniți la revizia \d+$/u }).click();
    await expect(page.getByText(/^Revizia \d+ este din nou în vigoare$/u)).toBeVisible();
    await expect(limit).toHaveValue('65');
    await page.getByRole('button', { name: 'Renunțați la ciornă' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Renunțați la ciornă' }).click();
    await expect(page.getByText(`Ciorna reviziei ${revision + 1} a fost ștearsă`)).toBeVisible();
    await expect(limit).toHaveValue(before);
  });

  await test.step('a verification rule: what a new one lacks holds the set back, and a changed one is published', async () => {
    await openView(page, 'Reguli de verificare');
    const revision = await nextRevision(page);
    await page.getByRole('button', { name: 'Adăugați o regulă' }).click();
    await publishButton(page).click();
    const held = page.getByRole('alert');
    await expect(held.getByRole('link')).toHaveText([/Regula nu are nicio întrebare/u, /Lipsește mesajul/u]);
    await expectNoAxeViolations(page);
    await page.getByRole('button', { name: 'Alte acțiuni pentru Regulă nouă' }).click();
    await page.getByRole('menuitem', { name: 'Eliminați regula' }).click();
    await expect(held).toHaveCount(0);

    await page.getByRole('textbox', { name: 'Pragul de schimbare față de anul trecut, în procente' }).fill('40');
    await publish(page);
    await expect(page.getByText(`Revizia ${revision} a fost publicată`)).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Pragul de schimbare față de anul trecut, în procente' })).toHaveValue('40');
  });

  const log = await openSystemLog(page);
  const acts = (what: string) => log.getByRole('row').filter({ hasText: what }).filter({ hasText: OPERATOR });
  await expect(acts('A publicat factori, praguri sau reguli de verificare')).toHaveCount(3);
  await expect(acts('A salvat ciorna unui set de factori, praguri sau reguli')).toHaveCount(3);
  await expect(acts('A renunțat la ciorna unui set de factori, praguri sau reguli')).toHaveCount(1);
  await expect(acts('A readus revizia anterioară a unui set de factori, praguri sau reguli')).toHaveCount(1);
});

async function expectNoAxeViolations(page: Page): Promise<void> {
  await settleAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);
}
