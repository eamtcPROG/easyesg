import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
import { settleAnimations } from '../web/support/animations';
import { restoreHelpSearchChips, seedHelpSearches, takeHelpSearchChips, type KeptChip } from './support/help-searches';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { currentTotpCode } from './support/totp';

/**
 * A-23 against the built console and the real api (task 232; `architecture.md` §12.5.6's task-232 row (4)). What only this
 * suite can prove: the destination is reached from the console's navigation; the help language is held in the address;
 * the frequent and the unanswered searches are drawn from what was recorded; a search written as a chip is shown at once
 * and taken off again; and nothing on it fails the accessibility scan. The api suite proves the lists' rules and the
 * refusals; this proves the screen presents and drives them.
 *
 * **What it needs and does not create**: nothing — it records the English searches it reads under its run's mark. **What
 * it leaves**: nothing — the English chips are taken aside first and put back after, with its searches deleted.
 */
const RUN_PREFIX = `e2e-help-searches-${process.pid}-${Date.now()}`;
const OPERATOR = `${RUN_PREFIX}-pa@easyesg.md`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const LOCALE = 'en';
const OFTEN = `scope two ${RUN_PREFIX}`;
const MISSING = `unpaid electricity ${RUN_PREFIX}`;

let kept: KeptChip[] = [];

test.beforeAll(async () => {
  kept = await takeHelpSearchChips(LOCALE);
  await seedHelpSearches([
    { words: OFTEN, locale: LOCALE, matched: 2 },
    { words: OFTEN, locale: LOCALE, matched: 2 },
    { words: MISSING, locale: LOCALE, matched: 0 },
  ]);
});

test.afterAll(async () => {
  await restoreHelpSearchChips({ locale: LOCALE, kept, mark: RUN_PREFIX });
  await cleanupOperators(RUN_PREFIX);
});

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

test('an operator reads what readers searched for, shows one search to readers and takes it off again', async ({ page }) => {
  provisionOperator({ email: OPERATOR, password: PASSWORD, totpSecret: TOTP_SECRET, role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR });
  await signIn(page);

  await page.getByRole('link', { name: 'Căutări în centrul de ajutor' }).click();
  await page.waitForURL('**/help-searches');
  await expect(page.getByRole('heading', { level: 1, name: 'Căutări în centrul de ajutor' })).toBeVisible();

  // The help language is the address's.
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page).toHaveURL(/[?&]locale=en(&|$)/u);
  await expect(page.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');

  const frequent = page.getByRole('region', { name: 'Căutate cel mai des' });
  await expect(frequent.getByRole('row', { name: new RegExp(OFTEN) }).getByRole('cell').nth(1)).toHaveText('2');
  const unanswered = page.getByRole('region', { name: 'Fără răspuns' });
  await expect(unanswered.getByRole('row', { name: new RegExp(MISSING) })).toBeVisible();

  await settleAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);

  // Written as readers will see it, and shown at once.
  await unanswered.getByRole('button', { name: `Arătați cititorilor „${MISSING}”` }).click();
  const dialog = page.getByRole('dialog', { name: 'Arătați căutarea cititorilor' });
  await dialog.getByRole('textbox', { name: 'Ce scrie pe buton' }).fill('Electricity we do not pay for');
  await dialog.getByRole('button', { name: 'Arătați', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const chips = page.getByRole('region', { name: 'Arătate cititorilor ca „Alții au căutat”' });
  await expect(chips.getByText('Electricity we do not pay for')).toBeVisible();
  await expect(unanswered.getByRole('row', { name: new RegExp(MISSING) })).toContainText('Arătată');

  await chips.getByRole('button', { name: 'Eliminați „Electricity we do not pay for”' }).click();
  await expect(chips.getByText('Electricity we do not pay for')).toHaveCount(0);
  await expect(chips).toContainText('Cititorilor nu li se arată nicio căutare');
});
