import { expect, test, type Page } from '../support/test';
import {
  cleanupAccounts,
  cleanupOrganizations,
  disclosureValueOf,
  grantMembership,
  seedReport,
  verificationTokenFor,
} from './support/db';
import { accountTrigger } from './support/session';

/**
 * S-07's draft-integrity pattern (task 35.2; UC-35, FR-37, FR-38, UX-34 … UX-37) — the claims the
 * deliverable makes, in a real browser against the real API: **every field change persists with no
 * explicit save, and the indicator tells the truth about pending writes.**
 *
 * Why a browser and not a unit: "persists" is a row in the database after a blur, "no explicit
 * save" is the absence of a control, and "the truth about pending writes" is what the indicator
 * says while the network is actually down. Playwright's `setOffline` is the one harness that can
 * make the last of those true rather than simulated, and `disclosureValueOf` reads the row itself
 * so the acknowledgement is checked against the commit it claims (NFR-56).
 *
 * The report is seeded straight to the database (task 35.1's `seedReport`) because there is no
 * way into the wizard through the product yet — S-06 and report creation are tasks 32.2.2 and 32.3.
 */
const RUN_PREFIX = `e2e-web-autosave-${process.pid}-${Date.now()}`;
const addressFor = (label: string) => `${RUN_PREFIX}-${label}@example.md`;
const PASSWORD = 'Parola123!';

/** B1's headcount and turnover — the catalogue's own Romanian labels, matched exactly. */
const EMPLOYEES = { elementKey: 'NumberOfEmployees', label: 'Numărul de angajați' };
const TURNOVER = { elementKey: 'Turnover', label: 'Cifra de afaceri' };

const SAVE_STATE_REGION = 'Starea salvării';

const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

async function signedInWithReport(
  page: Page,
  label: string,
  role?: 'editor' | 'viewer',
): Promise<{ reportId: string; organizationId: string }> {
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
    role,
  });
  organizations.push(organizationId);
  const reportId = await seedReport({ organizationId, name: `${RUN_PREFIX}-entity` });

  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/home');

  return { reportId, organizationId };
}

const openB1 = async (page: Page, reportId: string) => {
  await page.goto(`/reports/${reportId}/B1`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('B1');
};

const saveState = (page: Page) => page.getByRole('status', { name: SAVE_STATE_REGION });

/**
 * That **this field's** change is queued — §4.10's per-field marker, not the shell's indicator.
 *
 * The shell answers for the whole step, and since task 36.2 a step opens with its shown defaults
 * pending (FR-27): B1's `basis for preparation` is committed on arrival, so once the connection is
 * cut the indicator reads *În așteptare* **before the reporter has typed anything**. Every barrier
 * here that means *"the value I just entered is queued"* has to name the field, or it is satisfied
 * by a write the reporter never made — which is not a locator preference but the difference between
 * a test that can fail on its subject and one that cannot. Measured 4 Sep 2026: as the shell
 * assertion, the barrier below let `page.close()` land five times in eight before the durable write
 * had been issued, and the suite blamed the drain.
 *
 * The two markers are distinct words — the field says *În așteptare*, the shell *În așteptare —
 * fără conexiune* — and no state marker shares either (`field.markers` in the catalogue).
 */
const queuedMarker = (page: Page, label: string) =>
  page.getByRole('group', { name: label, exact: true }).getByText('În așteptare', { exact: true });

/**
 * Whether the change is in the **durable** queue — §4.10's *"IndexedDB-backed outbound queue"*,
 * read as itself.
 *
 * The screen cannot answer this. The reducer holds a change the instant it is made and the
 * indicator paints from the reducer, while the durable write is a transaction that commits a moment
 * later — so *"close the tab with the change still queued"* is a precondition no on-screen assertion
 * establishes. Measured 4 Sep 2026: the transaction was created in the same millisecond as the
 * change and `page.close()` still killed it before it committed, because IndexedDB commits when a
 * transaction goes idle and offers no synchronous flush to any page.
 *
 * **This is a barrier, not a wait.** A `readonly` transaction is ordered behind the `readwrite` one
 * already outstanding on the same database, so the read cannot answer until that write has
 * committed — and it answers `false`, rather than sleeping, if the write never went. Naming
 * IndexedDB here is not a leak: it is the store §4.10 specifies, and this is the test of it.
 */
const durablyQueued = (page: Page, elementKey: string): Promise<boolean> =>
  page.evaluate(async (key) => {
    const open = indexedDB.open('easyesg-autosave', 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error ?? new Error('IndexedDB open failed'));
    });
    try {
      const queues = await new Promise<unknown[]>((resolve) => {
        const all = db.transaction('pending', 'readonly').objectStore('pending').getAll();
        all.onsuccess = () => resolve(all.result);
      });
      return queues.some(
        (queue) =>
          Array.isArray(queue) &&
          queue.some((write: { elementKey?: unknown }) => write.elementKey === key),
      );
    } finally {
      db.close();
    }
  }, elementKey);

/**
 * The input for one question. `textbox` by name rather than `getByLabel`: the disclosure field's
 * group carries the same accessible name as its input on purpose (one visible label, UX-110), so a
 * label query resolves to both.
 */
const input = (page: Page, label: string) => page.getByRole('textbox', { name: label, exact: true });

/** Blur is the commit (FR-37): fill, then move focus away. A named object, not two adjacent strings. */
const answer = async (page: Page, target: { readonly label: string; readonly value: string }) => {
  const field = input(page, target.label);
  await field.fill(target.value);
  await field.press('Tab');
};

test('a value persists on blur with no save action, and reloads from the server (FR-37, UX-34, UX-36)', async ({
  page,
}) => {
  const { reportId, organizationId } = await signedInWithReport(page, 'blur');
  await openB1(page, reportId);

  // UX-34: there is no save button in the wizard.
  await expect(page.getByRole('button', { name: /salv/iu })).toHaveCount(0);
  await expect(saveState(page)).toHaveText(/sunt salvate/u);

  await answer(page, { label: EMPLOYEES.label, value: '42' });

  // The row is the acknowledgement: what the indicator says is checked against what committed.
  await expect
    .poll(() => disclosureValueOf({ organizationId, reportId, elementKey: EMPLOYEES.elementKey }))
    .toMatchObject({ valueNumeric: '42', state: 'ok' });
  await expect(saveState(page)).toHaveText(/sunt salvate/u);

  // Read back from the server, not from the browser's state.
  await page.reload();
  await expect(input(page, EMPLOYEES.label)).toHaveValue('42');
});

test('a value that is not a number is refused at the field and never sent', async ({ page }) => {
  const { reportId, organizationId } = await signedInWithReport(page, 'invalid');
  await openB1(page, reportId);

  await answer(page, { label: EMPLOYEES.label, value: 'abc' });

  await expect(page.getByText('Valoarea nu este un număr.', { exact: false })).toBeVisible();
  await expect(saveState(page)).toHaveText(/sunt salvate/u);
  expect(
    await disclosureValueOf({ organizationId, reportId, elementKey: EMPLOYEES.elementKey }),
  ).toBeNull();
});

test('offline changes queue, the reader is warned, and the queue drains on reconnection (FR-38, UX-35, UX-37)', async ({
  page,
  context,
}) => {
  const { reportId, organizationId } = await signedInWithReport(page, 'offline');
  await openB1(page, reportId);

  await context.setOffline(true);
  await answer(page, { label: TURNOVER.label, value: '1000' });

  // The field first: that *turnover* is queued is this test's own claim, and the shell's indicator
  // cannot carry it — B1's arrival default is pending too, and would satisfy it alone.
  await expect(queuedMarker(page, TURNOVER.label)).toHaveCount(1);
  // UX-35's third state, and UX-37's standing warning — in that order, both text.
  await expect(saveState(page)).toHaveText(/În așteptare — fără conexiune/u);
  await expect(page.getByText('Modificările nu au fost încă trimise')).toBeVisible();
  expect(
    await disclosureValueOf({ organizationId, reportId, elementKey: TURNOVER.elementKey }),
  ).toBeNull();

  await context.setOffline(false);

  await expect
    .poll(() => disclosureValueOf({ organizationId, reportId, elementKey: TURNOVER.elementKey }))
    .toMatchObject({ valueNumeric: '1000' });
  await expect(saveState(page)).toHaveText(/sunt salvate/u);
  await expect(page.getByText('Modificările nu au fost încă trimise')).toHaveCount(0);
});

test('a queued change survives the tab being closed and is sent when the report is next opened (FR-38, §4.10)', async ({
  page,
  context,
}) => {
  const { reportId, organizationId } = await signedInWithReport(page, 'durable');
  await openB1(page, reportId);

  await context.setOffline(true);
  await answer(page, { label: EMPLOYEES.label, value: '7' });
  await expect(queuedMarker(page, EMPLOYEES.label)).toHaveCount(1);
  // The screen says queued; the queue itself is what this test then closes the tab on.
  await expect.poll(() => durablyQueued(page, EMPLOYEES.elementKey)).toBe(true);

  // Close the tab with the change still queued. Nothing has reached the API.
  await page.close();
  expect(
    await disclosureValueOf({ organizationId, reportId, elementKey: EMPLOYEES.elementKey }),
  ).toBeNull();

  // A new tab, connection back: opening the report drains what the old tab left in IndexedDB.
  await context.setOffline(false);
  const next = await context.newPage();
  await openB1(next, reportId);
  await expect
    .poll(() => disclosureValueOf({ organizationId, reportId, elementKey: EMPLOYEES.elementKey }))
    .toMatchObject({ valueNumeric: '7' });
  await expect(saveState(next)).toHaveText(/sunt salvate/u);
});

/**
 * **One refused answer no longer holds the rest** (task 218; FR-38 behaviour 5, AC-6; §12.5.6's task-218 row).
 *
 * The case that found it: a queued write the api refuses for its own sake, flushed with the reporter's other answers.
 * Before this task every save was refused with it, on every step, for as long as the queue held it. **Planted in the
 * durable queue** because no screen will send one — that is the point of the fields offering only what the api admits —
 * while a queue a release ago could hold one, which is how it reached a reporter.
 */
test('a refused answer is set aside and named, and every other answer still saves (task 218)', async ({
  page,
  context,
}) => {
  const { reportId, organizationId } = await signedInWithReport(page, 'set-aside');
  await openB1(page, reportId);

  // A real change queued offline, so the queue's own record exists under the account's scope.
  await context.setOffline(true);
  await answer(page, { label: EMPLOYEES.label, value: '12' });
  await expect.poll(() => durablyQueued(page, EMPLOYEES.elementKey)).toBe(true);
  // And beside it, a value under a member the pollutant axis does not declare — refused by the api, for its own sake.
  await page.evaluate(async () => {
    const open = indexedDB.open('easyesg-autosave', 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error ?? new Error('IndexedDB open failed'));
    });
    try {
      const store = db.transaction('pending', 'readwrite').objectStore('pending');
      const [scope] = await new Promise<IDBValidKey[]>((resolve) => {
        const keys = store.getAllKeys();
        keys.onsuccess = () => resolve(keys.result);
      });
      if (scope === undefined) throw new Error('no queue to plant beside');
      const queue = await new Promise<unknown[]>((resolve) => {
        const read = store.get(scope);
        read.onsuccess = () => resolve(read.result as unknown[]);
      });
      await new Promise<void>((resolve) => {
        const written = store.put(
          [
            ...queue,
            {
              elementKey: 'AmountOfEmissionToAir',
              dimensionKey: 'NotAPollutantMember',
              ordinal: 0,
              valueNumeric: '12',
              unitCode: 'kg',
              state: 'ok',
            },
          ],
          scope,
        );
        written.onsuccess = () => resolve();
      });
    } finally {
      db.close();
    }
  });
  await page.close();

  // Reopened online: the queue is restored and sent in one request, which the api partly refuses.
  await context.setOffline(false);
  const next = await context.newPage();
  await openB1(next, reportId);

  // The rest is on the record…
  await expect
    .poll(() => disclosureValueOf({ organizationId, reportId, elementKey: EMPLOYEES.elementKey }))
    .toMatchObject({ valueNumeric: '12' });
  // …and the refused one is named, with a way to its field on B4, while the indicator says it is not all saved.
  const banner = next.getByRole('status').filter({ hasText: 'O modificare nu a fost salvată' });
  await expect(banner).toBeVisible();
  await expect(banner.getByRole('listitem')).toHaveCount(1);
  await expect(banner.getByRole('link')).toHaveAttribute('href', /\/B4#/u);
  await expect(saveState(next)).toHaveText(/Salvarea nu a reușit/u);

  // **It holds nothing back**: a later answer saves on its own.
  await answer(next, { label: TURNOVER.label, value: '500000' });
  await expect
    .poll(() => disclosureValueOf({ organizationId, reportId, elementKey: TURNOVER.elementKey }))
    .toMatchObject({ valueNumeric: '500000' });

  // And letting it go clears the banner and the indicator.
  await banner.getByRole('button', { name: 'Renunțați la modificare' }).click();
  await expect(banner).toHaveCount(0);
  await expect(saveState(next)).toHaveText(/sunt salvate/u);
});

test('leaving the wizard with unsent changes asks first, with a chance to stay (UX-37)', async ({
  page,
  context,
}) => {
  const { reportId } = await signedInWithReport(page, 'leave');
  await openB1(page, reportId);

  await context.setOffline(true);
  await answer(page, { label: EMPLOYEES.label, value: '3' });
  await expect(queuedMarker(page, EMPLOYEES.label)).toHaveCount(1);

  await page.getByRole('link', { name: /Ieșiți din raport/u }).click();
  const dialogue = page.getByRole('alertdialog');
  await expect(dialogue).toBeVisible();
  await expect(dialogue).toContainText('Ieșiți cu modificări netrimise?');

  await dialogue.getByRole('button', { name: 'Rămâneți în raport' }).click();
  await expect(dialogue).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/reports/${reportId}/B1$`, 'u'));
  await context.setOffline(false);
});

test('a view-only member sees the same step read-only, told why and what restores editing (UX-13)', async ({
  page,
}) => {
  const { reportId } = await signedInWithReport(page, 'viewer', 'viewer');
  await openB1(page, reportId);

  await expect(page.getByText('Aveți acces doar pentru citire', { exact: true })).toBeVisible();
  // Affordances removed, not disabled: no input for the question, and no save state to report. The answer is behind a
  // lock that says why in the same words, for a reader who meets the field before the banner (task 290).
  await expect(
    page.getByRole('group', { name: EMPLOYEES.label }).getByText('Nu se poate modifica: aveți acces doar pentru citire', { exact: false }),
  ).toHaveCount(1);
  await expect(input(page, EMPLOYEES.label)).toHaveCount(0);
  await expect(page.getByRole('status', { name: SAVE_STATE_REGION })).toHaveCount(0);
  // The question is still on the screen, with its answer state.
  await expect(page.getByRole('group', { name: EMPLOYEES.label })).toBeVisible();
});

/**
 * UX-37's third trigger, and UC-06's third step (task 93): a sign-out that would abandon the queue sends it
 * first where it can, and asks where it cannot.
 *
 * **Both journeys hold the write rather than pulling the connection**, and the second one is why: signing
 * out is itself a request to the server, so a browser taken offline could not sign out at all. A refused
 * write — a period locked while the reporter typed (FR-22) — blocks the queue with the network up, which is
 * the state UX-37's question exists for.
 */
const signOutFromMenu = async (page: Page, email: string) => {
  await accountTrigger(page, { email }).click();
  await page.getByRole('menuitem', { name: 'Ieșiți din cont' }).click();
};

test('signing out while a change is still going sends it first (UC-06, UX-37)', async ({ page }) => {
  const email = addressFor('signout-sends');
  const { reportId, organizationId } = await signedInWithReport(page, 'signout-sends');
  await openB1(page, reportId);
  // B1 commits a default on arrival (FR-27), so the step settles before the only change that matters here.
  await expect(saveState(page)).toHaveText(/sunt salvate/u);

  // The write is held open, so *sent first* is observable rather than a race this test would win anyway.
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/v1/reports/*/values', async (route) => {
    await held;
    await route.continue();
  });

  await answer(page, { label: EMPLOYEES.label, value: '9' });
  await signOutFromMenu(page, email);

  // Nothing is asked, and the reader has not left: the sign-out is waiting for the answer to go.
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/reports/${reportId}/B1$`, 'u'));

  release();
  await page.waitForURL('**/sign-in');
  await expect
    .poll(() => disclosureValueOf({ organizationId, reportId, elementKey: EMPLOYEES.elementKey }))
    .toMatchObject({ valueNumeric: '9' });
});

test('signing out while a change cannot be sent asks first, with a chance to stay (UX-37, UC-06)', async ({
  page,
}) => {
  const email = addressFor('signout-asks');
  const { reportId, organizationId } = await signedInWithReport(page, 'signout-asks');
  await openB1(page, reportId);
  await expect(saveState(page)).toHaveText(/sunt salvate/u);

  // The api refuses the write, as a period locked mid-session would (FR-22): the queue is stuck with the
  // connection up, which is the only state in which a sign-out would abandon anything.
  await page.route('**/api/v1/reports/*/values', (route) =>
    route.fulfill({
      status: 409,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'https://easyesg.md/problems/period-locked', status: 409 }),
    }),
  );

  await answer(page, { label: EMPLOYEES.label, value: '4' });
  await expect(saveState(page)).toHaveText(/Salvarea nu a reușit/u);

  await signOutFromMenu(page, email);
  const dialogue = page.getByRole('alertdialog');
  await expect(dialogue).toBeVisible();
  await expect(dialogue).toContainText('Ieșiți din cont cu răspunsuri netrimise?');

  // The chance to cancel UX-37 asks for: the reader stays signed in, and so does the queue.
  await dialogue.getByRole('button', { name: 'Rămâneți în cont' }).click();
  await expect(dialogue).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/reports/${reportId}/B1$`, 'u'));
  // Still held: the field's own marker says so, where the shell's indicator would also answer for B1's
  // arrival default. *În așteptare* is the offline marker and cannot appear here, so it would prove nothing.
  await expect(
    page.getByRole('group', { name: EMPLOYEES.label, exact: true }).getByText('Nesalvat', { exact: true }),
  ).toHaveCount(1);

  // Asked again and answered, the session ends and the answer stays on this device, unsent.
  await signOutFromMenu(page, email);
  await expect(dialogue).toBeVisible();
  await dialogue.getByRole('button', { name: 'Ieșiți oricum' }).click();
  await page.waitForURL('**/sign-in');
  expect(
    await disclosureValueOf({ organizationId, reportId, elementKey: EMPLOYEES.elementKey }),
  ).toBeNull();
});
