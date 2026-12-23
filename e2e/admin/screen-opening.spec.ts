import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type BrowserContext, type Page } from '../support/test';
import { screenAddresses } from './support/console-addresses';
import { OPERATOR_ROLE, cleanupOperators, provisionOperator } from './support/provision';
import { currentTotpCode } from './support/totp';

/**
 * A console address opens on one wait, not three (task 277.1; `architecture.md` §12.5.6's task-277 rows (2) … (4)).
 *
 * **The probe is held back until the screen's reads have been asked**, which is the property itself rather than a timing:
 * a screen that waited for the guard would never ask, and the test would time out naming it. Once released, each read
 * must have been sent **once** — an answer that arrives before the screen's code is drawn as it is, and the recorded
 * ones among these write one line in the access log for one opening. A-04's
 * mapping is here by an address that names its pair (task 278.3), which starts the pair's two reads beside the console's;
 * one that names none has them to wait for, since the pair it opens is the console's answer to give.
 *
 * **And the words load with the screen** (277.2, row (5)): the catalogue is a file per screen, and the scripts a page
 * downloads are read for a sentence of each — none on the sign-in page, its own on a screen. `screen-words.spec.ts`
 * holds which words a route asks for; only the built page says which chunk the bundler put them in.
 */
const RUN_PREFIX = `e2e-opening-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';
const TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

const SESSION = '/auth/admin/session';

/** The two versions the seed registers, which A-04's address can name. */
const PAIR = { from: '2026-02-01', to: '2026-05-01' } as const;

/**
 * Each address and the reads it opens with, as the api is asked for them — and, for a screen of several views, a read
 * that is another view's and is left to it (task 294).
 */
const OPENINGS: readonly { readonly address: string; readonly reads: readonly string[]; readonly leaves?: readonly string[] }[] = [
  { address: '/organizations', reads: ['/admin/organizations'] },
  { address: '/accounts', reads: ['/admin/accounts'], leaves: ['/admin/audit-log'] },
  { address: '/accounts?view=log', reads: ['/admin/accounts', '/admin/audit-log'] },
  { address: '/content', reads: ['/admin/content'] },
  { address: '/taxonomy', reads: ['/admin/taxonomy'], leaves: ['/admin/taxonomy/migration-runs'] },
  { address: '/taxonomy?view=runs', reads: ['/admin/taxonomy', '/admin/taxonomy/migration-runs'] },
  {
    address: `/taxonomy?view=mapping&from=${PAIR.from}&to=${PAIR.to}`,
    leaves: ['/admin/taxonomy/migration-runs'],
    reads: [
      '/admin/taxonomy',
      `/admin/taxonomy/mappings/${PAIR.from}/${PAIR.to}/proposal`,
      `/admin/taxonomy/label-diff/${PAIR.from}/${PAIR.to}`,
    ],
  },
  { address: '/rules', reads: ['/admin/rules', '/admin/rules/vocabulary'] },
  { address: '/metrics', reads: ['/admin/metrics'] },
  { address: '/support-access', reads: ['/admin/support-access', '/admin/support-access/with-requests'] },
  {
    address: '/support-access?view=log',
    reads: ['/admin/support-access'],
    leaves: ['/admin/support-access/with-requests'],
  },
  { address: '/support-requests', reads: ['/admin/support-requests'] },
  { address: '/support-requests?view=data', reads: ['/admin/data-subject-requests'] },
  { address: '/help-searches', reads: ['/admin/help-searches'] },
  { address: '/notification-templates', reads: ['/admin/notification-categories'] },
  { address: '/identity-providers', reads: ['/admin/identity-providers'] },
  { address: '/legal-controller', reads: ['/admin/legal-controller'] },
  { address: '/platform-status', reads: ['/admin/platform-status'] },
  { address: '/credentials', reads: ['/admin/credentials'] },
];

test.describe.configure({ mode: 'serial' });

let context: BrowserContext;

async function signIn(page: Page, label: string) {
  const email = `${RUN_PREFIX}-${label}@easyesg.md`;
  provisionOperator({
    email,
    password: PASSWORD,
    totpSecret: TOTP_SECRET,
    role: OPERATOR_ROLE.PLATFORM_ADMINISTRATOR,
  });
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Continuați' }).click();
  await page.getByLabel('Cod de verificare').fill(currentTotpCode(TOTP_SECRET));
  await page.getByRole('button', { name: 'Continuați în consolă' }).click();
}

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/sign-in');
  await signIn(page, 'opening');
  await page.waitForURL('**/organizations');
  await page.close();
});

test.afterAll(async () => {
  await context.close();
  await cleanupOperators(RUN_PREFIX);
});

/** Every read the page sends the api from here on, by its path — the version prefix and the query left out. */
function readsOf(page: Page): string[] {
  const sent: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() === 'GET' && path.startsWith('/api/v1/')) sent.push(path.slice('/api/v1'.length));
  });
  return sent;
}

test('every screen of the console is among the openings', () => {
  const opened = OPENINGS.map(({ address }) => address.split('?')[0]);
  expect(screenAddresses().filter((address) => !opened.includes(address))).toEqual([]);
});

for (const { address, reads, leaves = [] } of OPENINGS) {
  test(`${address} asks for its data before the session has answered, and once`, async () => {
    const page = await context.newPage();
    const sent = readsOf(page);
    let release = () => {};
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(`**/api/v1${SESSION}`, async (route) => {
      await released;
      await route.continue();
    });

    await page.goto(address, { waitUntil: 'commit' });
    await expect.poll(() => reads.filter((read) => !sent.includes(read))).toEqual([]);
    // Nothing is drawn of the realm until the guard has answered.
    await expect(page.getByRole('banner')).toHaveCount(0);
    release();

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(sent.filter((path) => [...reads, ...leaves].includes(path)).toSorted()).toEqual(reads.toSorted());
    await page.close();
  });
}

test('a hover warms a screen’s code and reads nothing, and the press then reads it once', async () => {
  const page = await context.newPage();
  await page.goto('/organizations');
  await expect(page.getByRole('heading', { level: 1, name: 'Organizații' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  const sent = readsOf(page);

  const link = page.getByRole('navigation').getByRole('link', { name: 'Conturi de administrator' });
  const code = page.waitForResponse((response) => /\/assets\/accounts-[^/]+\.js$/u.test(response.url()));
  await link.hover();
  await code;
  await page.waitForLoadState('networkidle');
  expect(sent).toEqual([]);

  await link.click();
  await page.waitForURL('**/accounts');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(sent).toEqual(['/admin/accounts']);
  await page.close();
});

test('an address opened signed out leads back to its screen, drawn from the new session’s answer', async ({ page }) => {
  await page.goto('/accounts');
  await page.waitForURL('**/sign-in?*redirect=*');
  await page.waitForLoadState('networkidle');

  await signIn(page, 'returning');

  // The refusals the first arrival read are not what the screen draws, which would lead here again (§12.5.6 (2)).
  await page.waitForURL('**/accounts');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(new URL(page.url()).pathname).toBe('/accounts');
});

const WORDS = fileURLToPath(new URL('../../apps/admin/src/messages/ro', import.meta.url));

/** Every sentence in a word file, cut at what a bundle may write another way — quotes, line breaks, arguments. */
const sentencesOf = (words: unknown): readonly string[] =>
  typeof words === 'string'
    ? words.split(/["'`\\\n{}]/u)
    : Object.values(words as Record<string, unknown>).flatMap(sentencesOf);

/** Each screen's longest sentence, which no other file repeats, by its word file's name. */
const SENTENCES = new Map(
  readdirSync(WORDS)
    .filter((name) => name !== 'console.json')
    .map((name) => {
      const sentences = sentencesOf(JSON.parse(readFileSync(join(WORDS, name), 'utf8')));
      return [basename(name, '.json'), sentences.reduce((long, next) => (next.length > long.length ? next : long))];
    }),
);

/** The screens whose words the scripts of `address` hold, once the page has everything it loads by itself. */
async function wordsLoadedAt(page: Page, address: string): Promise<readonly string[]> {
  const scripts: Promise<string>[] = [];
  page.on('response', (response) => {
    if (new URL(response.url()).pathname.endsWith('.js')) scripts.push(response.text());
  });
  await page.goto(address);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
  const loaded = (await Promise.all(scripts)).join('\n');
  return [...SENTENCES].filter(([, sentence]) => loaded.includes(sentence)).map(([name]) => name);
}

test('the sign-in page loads no screen’s words, and a screen loads its own', async ({ page: visitor }) => {
  expect(SENTENCES.size).toBeGreaterThan(0);
  expect(await wordsLoadedAt(visitor, '/sign-in')).toEqual([]);

  const page = await context.newPage();
  expect(await wordsLoadedAt(page, '/accounts')).toEqual(['accounts', 'names']);
  await page.close();
});
