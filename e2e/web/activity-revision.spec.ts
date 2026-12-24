import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../support/test';
import { settleAnimations } from './support/animations';
import {
  cleanupAccounts,
  cleanupOrganizations,
  grantMembership,
  seedOpenPeriod,
  verificationTokenFor,
} from './support/db';
import {
  publishActivityRevision,
  restoreSlot,
  snapshotActivityRevision,
  type SlotSnapshot,
} from './support/provider-config';

/**
 * An entity's activities after the classifier's revision changed, on S-13 in a real browser (task 297; FR-17): the list
 * marks the entity, the record shows each old code with what it became, one press takes the clear ones, a split one is
 * chosen, and nothing is stored before the save.
 *
 * **It puts Rev. 2.1 in force itself**, whichever side of 1 January 2027 it runs on, and puts back what it found — a
 * publication every other spec's picker reads, so this spec runs alone (`runs-alone.ts`). The api reads the restored
 * revision within its store's poll, which the next spec does not wait for: the others pick codes both revisions hold.
 */
const RUN_PREFIX = `e2e-web-activity-revision-${process.pid}-${Date.now()}`;
const EMAIL = `${RUN_PREFIX}@example.md`;
const PASSWORD = 'Parola123!';
const NAME = `${RUN_PREFIX} Cafeneaua`;
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** The api polls its store within five seconds. */
const STORE_POLL = { timeout: 20_000, intervals: [500, 1_000] };

const organizations: string[] = [];
let found: SlotSnapshot | null = null;

test.afterAll(async () => {
  if (found !== null) await restoreSlot(found);
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

async function signedIn(page: Page): Promise<string> {
  await page.goto('/register');
  await page.getByLabel('Prenume').fill('Ana');
  await page.getByLabel('Nume de familie').fill('Popescu');
  await page.getByLabel('E-mail de serviciu').fill(EMAIL);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox', { name: /Am citit și accept/ }).check();
  await page.getByRole('button', { name: 'Creați contul' }).click();
  await page.waitForURL('**/verify');
  await page.goto(`/verify?token=${await verificationTokenFor(EMAIL)}`);
  await page.getByRole('button', { name: 'Confirmați adresa' }).click();
  const organizationId = await grantMembership({ email: EMAIL, organizationName: RUN_PREFIX });
  organizations.push(organizationId);
  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(EMAIL);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/home');
  return organizationId;
}

test('an administrator replaces the codes of an earlier classifier, and only the save stores them', async ({ page }) => {
  const organizationId = await signedIn(page);
  const { entityId } = await seedOpenPeriod({ organizationId, name: NAME, activities: ['2:62.01', '2:56.10'] });
  found = await snapshotActivityRevision();
  await publishActivityRevision(found, '2.1');

  const row = page.getByRole('row').filter({ hasText: NAME });
  const mark = row.getByText('2 coduri de verificat', { exact: true });
  await expect(async () => {
    await page.goto('/entities');
    await expect(mark).toHaveCount(1, { timeout: 1_000 });
  }).toPass(STORE_POLL);
  // Named as they were chosen, in the classifier they are from.
  await expect(row).toContainText('Activităţi de realizare a soft-ului la comandă (software orientat client)');

  await page.goto(`/entities/${entityId}`);
  const activities = page.getByRole('list', { name: 'Activitățile alese' });
  const notice = page.getByRole('alert').filter({ hasText: '2 activități sunt din ediția anterioară a CAEM' });
  await expect(notice).toHaveCount(1);
  await expect(activities.getByRole('listitem').first()).toContainText('62.10');
  await page.waitForLoadState('networkidle');
  await settleAnimations(page);
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

  // One press takes the code there is no doubt about; the split one keeps waiting, and the save goes through with it.
  await page.getByRole('button', { name: 'Preluați codul nou' }).click();
  await expect(activities).toBeFocused();
  await expect(activities.getByRole('listitem')).toHaveCount(2);
  await expect(activities).not.toContainText('62.01');
  await page.reload();
  await expect(activities).toContainText('62.01');
  await page.getByRole('button', { name: 'Preluați codul nou' }).click();
  await page.getByRole('button', { name: 'Salvați modificările' }).click();
  await expect(page.getByText('Entitatea a fost salvată')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('alert').filter({ hasText: 'O activitate este din ediția anterioară a CAEM' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: /^Preluați/ })).toHaveCount(0);
  await activities.getByLabel('Ce a devenit codul 56.10 în ediția nouă').click();
  await expect(page.getByRole('option')).toHaveCount(2);
  await page.getByRole('option', { name: /unităților mobile de alimentație/ }).click();
  await expect(activities).toBeFocused();
  await expect(activities).toContainText('56.12');
  await expect(activities).not.toContainText('56.10');
  await page.getByRole('button', { name: 'Salvați modificările' }).click();
  await expect(page.getByText('Entitatea a fost salvată')).toBeVisible();

  await page.goto('/entities');
  await expect(row).toContainText('Activități de realizare a soft-ului');
  await expect(row).not.toContainText('de verificat');
});
