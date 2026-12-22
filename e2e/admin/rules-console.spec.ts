import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
import { settleAnimations } from '../web/support/animations';
import { restoreSchedule, snapshotSchedule, type ScheduleSnapshot } from './support/configuration-schedule';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { openSystemLog, openView } from './support/system-log';
import { currentTotpCode } from './support/totp';

/**
 * A-05 against the built console and the real api (task 263; UC-80 … UC-82; FR-71 … FR-74): a Platform Administrator
 * publishes one slot of each family — Moldova's emission factor set for the window it was read in, the applicability
 * thresholds and the validation rule set — each against the revision it read, so each comes back at a later revision
 * and still one slot; a text that is not JSON is stopped at the field first and pressing Publicați sends nothing; and A-08's log holds the three publications. The api suite proves
 * what each family's reader refuses; this proves the screen sends what it read. Axe runs on the rules' view.
 *
 * **What it needs and does not create**: the three families' artefacts, which the test stack's `config:seed`
 * publishes. Each slot is published as read, so nothing a report reads changes, and each slot's schedule is put back as
 * it was found.
 */
const RUN_PREFIX = `e2e-rules-${process.pid}-${Date.now()}`;
const OPERATOR = `${RUN_PREFIX}-pa@easyesg.md`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Each family's region title, and the slot of it the journey publishes. */
const FAMILIES = [
  { title: 'Factori de emisie', kind: 'emission_factor_set', scope: 'md' },
  { title: 'Praguri de aplicabilitate', kind: 'disclosure_applicability', scope: 'vsme' },
  { title: 'Reguli de verificare', kind: 'validation_rule_set', scope: 'vsme' },
] as const;

let schedules: ScheduleSnapshot[] = [];

test.beforeAll(async () => {
  schedules = await Promise.all(FAMILIES.map(({ kind, scope }) => snapshotSchedule({ kind, scope })));
  provisionOperator({ email: OPERATOR, password: PASSWORD, totpSecret: TOTP_SECRET, role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR });
});

test.afterAll(async () => {
  for (const schedule of schedules) await restoreSchedule(schedule);
  await cleanupOperators(RUN_PREFIX);
});

/** The slot's text field's name: its scope and the revision it was read at. */
const slotName = (family: (typeof FAMILIES)[number]) => new RegExp(`^${family.scope}, revizia \\d+$`, 'u');

const slotField = (page: Page, family: (typeof FAMILIES)[number]) =>
  page.getByRole('region', { name: family.title }).getByRole('textbox', { name: slotName(family) });

const revisionOf = async (page: Page, family: (typeof FAMILIES)[number]): Promise<number> => {
  const field = slotField(page, family);
  // One slot per scope in each family the seed publishes — a second window would make this ambiguous, and fail here.
  await expect(field).toHaveCount(1);
  // The accessible name, as the role locator matched it — the first line of the field's snapshot.
  const snapshot = await field.ariaSnapshot();
  return Number.parseInt(/revizia (\d+)/u.exec(snapshot.split('\n')[0] ?? '')?.[1] ?? '', 10);
};

test('each family’s slot is published for the window and revision it was read at, and the log names each', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(OPERATOR);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuați' }).click();
  await page.getByLabel('Cod de verificare').fill(currentTotpCode(TOTP_SECRET));
  await page.getByRole('button', { name: 'Continuați în consolă' }).click();
  await page.waitForURL('**/organizations');
  await page.getByRole('navigation', { name: 'Secțiunile consolei' }).getByRole('link', { name: 'Factori și reguli' }).click();
  await page.waitForURL('**/rules');
  await expect(page.getByRole('heading', { level: 1, name: 'Factori și reguli' })).toBeVisible();

  // A text that is not JSON is named at the field as it is typed, and pressing Publicați sends nothing: the slot is
  // still at the revision it was read at.
  const rules = FAMILIES[2];
  await openView(page, rules.title);
  const ruleRevision = await revisionOf(page, rules);
  const ruleText = await slotField(page, rules).inputValue();
  await slotField(page, rules).fill(`${ruleText}}`);
  await expect(slotField(page, rules)).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('region', { name: rules.title })).toContainText('Textul nu este un JSON valid');
  await page
    .getByRole('region', { name: rules.title })
    .locator('form')
    .filter({ has: page.getByRole('textbox', { name: slotName(rules) }) })
    .getByRole('button', { name: 'Publicați' })
    .click();
  await page.reload();
  expect(await revisionOf(page, rules)).toBe(ruleRevision);
  await slotField(page, rules).fill(ruleText);
  await expect(slotField(page, rules)).not.toHaveAttribute('aria-invalid', 'true');
  await expectNoAxeViolations(page);

  for (const family of FAMILIES) {
    // Each family is a view of its own, and only the open one is on the page.
    await openView(page, family.title);
    await expect(page.getByRole('region')).toHaveCount(1);
    const before = await revisionOf(page, family);
    // `has` is read inside each form, so its locator is the field's own, not the region's.
    const form = page
      .getByRole('region', { name: family.title })
      .locator('form')
      .filter({ has: page.getByRole('textbox', { name: slotName(family) }) });
    await form.getByRole('button', { name: 'Publicați' }).click();
    // A slot's next revision is the highest it has held plus one, over every window and draft — so later, not read + 1.
    // Read through `revisionOf`, which also holds the slot to one field: a publication that opened a second window
    // would fail here.
    await expect.poll(async () => revisionOf(page, family)).toBeGreaterThan(before);
  }

  const log = await openSystemLog(page);
  await expect(
    log.getByRole('row').filter({ hasText: 'A publicat factori, praguri sau reguli de verificare' }).filter({ hasText: OPERATOR }),
  ).toHaveCount(FAMILIES.length);
});

async function expectNoAxeViolations(page: Page): Promise<void> {
  await settleAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);
}
