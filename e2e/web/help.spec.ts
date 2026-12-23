import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { STACK_API_BASE } from '../stack';
import { expect, test, type Locator, type Page } from '../support/test';
import {
  cleanupAccounts,
  cleanupHelpSearches,
  cleanupOrganizations,
  cleanupSupportRequests,
  grantMembership,
  helpReadingCounts,
  helpSearchesEndingWith,
  helpVoteRow,
  markSupportRequestsFrom,
  replaceHelpSearchChips,
  seedReport,
  setHelpVoteRow,
  supportAttachmentsFrom,
  supportRequestsFrom,
  verificationTokenFor,
} from './support/db';
import { publishPlatformStatus, restoreSlot, snapshotPlatformStatus } from './support/provider-config';
import { REGISTERED_DISPLAY_NAME, accountTrigger } from './support/session';

/**
 * The help centre in a real browser (tasks 77, 227; UC-180 … UC-182; S-32, S-33, S-34), as `EasyESG Help
 * Centre.dc.html`'s artboards draw it: the library as topic cards and narrowed on the server, an article with its short
 * answer first and in the help's language the address chose, a request to support sent and given its reference, and
 * help first in every chrome's actions (UX-109), marked current inside the help centre.
 *
 * **The chrome is the session's and the content is not** (`architecture.md` §12.5.6's task-77 row (10)): a visitor
 * reads the help centre under the public band and footer, a member under the global tier — the same library either way,
 * and S-34 names a member from the account rather than asking. Each journey says which it is.
 *
 * Reads task 76's seeded library: six topics, an article in each, every one in all three languages. Since task 230 an
 * article opened here is a reading the api counts, kept with no limit, so a member's *Asked most this month* is drawn
 * by the time S-34's member journey reaches S-32 — S-33's journeys have read articles by then. An article that
 * fell back to Romanian is `article-card.spec.tsx`'s, since no seeded article can.
 */
const RUN_PREFIX = `e2e-web-help-${process.pid}-${Date.now()}`;
const PASSWORD = 'Parola123!';

const TOPICS = [
  'Primul raport',
  'Completarea secțiunilor',
  'Cifre, unități, calcule',
  'Entități, perioade, blocare',
  'Export și transmitere',
  'Cont și utilizatori',
];
const ENERGY = 'Cum devin facturile de energie emisiile din B3';
const ENERGY_RU = 'Как счета за энергию превращаются в выбросы раздела B3';
const ASKS = 'Ce vă cere raportul și ce să pregătiți';
const ROLES = 'Ce poate face fiecare rol';
const HELP = 'Centrul de ajutor';
const ASKED_MOST = 'Întrebate cel mai des luna aceasta';
const NOTHING_ANSWERED = 'Nimic de aici nu v-a răspuns?';
const PLATFORM_STATUS = 'Starea platformei';
const TAKE_AWAY = 'De luat cu dumneavoastră';
const FREE_TO_DOWNLOAD = 'Gratuit, de descărcat';
/** The seeded downloads' Romanian titles, in the order both cards draw them (the task-234 row (5)). */
const KNOWN = 'Se trimit odată cu mesajul, ca să nu fie nevoie să le descrieți';
/** Ten words and more, sharing B3's energy article's own: what *While you write* needs to offer it (task 236). */
const QUESTION = 'Cum transform facturile de energie electrică în emisii pentru B3 dacă furnizorul nu indică consumul lunar?';
const DOWNLOADS = ['Lista datelor de strâns', 'Ce cere VSME, pe o singură pagină', 'Foaia de lucru pentru consumul de energie'];
/** The api writes the readings it gathered every five seconds (§12.5.6's task-230 row (1)); a little past one interval. */
const READINGS_WRITTEN_MS = 6_500;
/**
 * Chișinău's wall clock, as a reader of the help is told the time — restated here rather than imported, so the page is
 * held to what the reader should see, not to whatever the web's named formats say (Stage 4's close review).
 */
const SUPPORT_TIME_ZONE = 'Europe/Chisinau';
const STATUS_WINDOW: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: SUPPORT_TIME_ZONE,
};
const supportClock = (at: number): string =>
  new Intl.DateTimeFormat('ro', { timeStyle: 'short', timeZone: SUPPORT_TIME_ZONE }).format(new Date(at));

/** The router's prefetch of an address, answered — a request Next marks with its prefetch header. */
async function prefetchOf(page: Page, matches: (url: URL) => boolean): Promise<void> {
  await page.waitForResponse(
    (response) => response.request().headers()['next-router-prefetch'] !== undefined && matches(new URL(response.url())),
    { timeout: 15_000 },
  );
}

/** When the api says a request sent now is answered by, on Chișinău's clock — the channel S-34 reads, with no session. */
async function replyHourInChisinau(): Promise<string> {
  const response = await fetch(`${STACK_API_BASE}/support/channel`);
  const body = (await response.json()) as { object: { replyExpectedBy: number } };
  return supportClock(body.object.replyExpectedBy);
}

/** A seeded download's committed digest, as its artefact in `config/seed` names it — what the saved bytes must hash to. */
const committedDigest = (input: { readonly key: string; readonly locale: string }): string =>
  (
    JSON.parse(
      readFileSync(new URL(`../../config/seed/help-download.${input.key}.json`, import.meta.url), 'utf8'),
    ) as { locales: Record<string, { sha256: string }> }
  ).locales[input.locale].sha256;

const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupHelpSearches(RUN_PREFIX);
  await cleanupSupportRequests(RUN_PREFIX);
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

async function signedIn(
  page: Page,
  label: string,
): Promise<{ email: string; organizationName: string; organizationId: string }> {
  const email = `${RUN_PREFIX}-${label}@example.md`;
  const organizationName = `${RUN_PREFIX}-${label}`;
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

  const organizationId = await grantMembership({ email, organizationName });
  organizations.push(organizationId);

  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  await page.waitForURL('**/home');
  return { email, organizationName, organizationId };
}

/** The level-two headings of the screen's own content — asserted with `toHaveText([...])`, exact in count and order. */
const sectionHeadings = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 });

/** The banner's visible links, named as a screen reader names them — the brand first, then the actions. */
const bannerLinks = (banner: Locator) =>
  banner
    .getByRole('link')
    .evaluateAll((links) =>
      links
        .filter((link) => link.checkVisibility())
        .map((link) => link.getAttribute('aria-label') ?? link.textContent?.trim() ?? ''),
    );

async function choose(page: Page, input: { readonly field: string; readonly option: string }): Promise<void> {
  await page.getByRole('combobox', { name: input.field }).click();
  await page.getByRole('option', { name: input.option, exact: true }).click();
}

test.describe('S-32, the library', () => {
  test('is laid out as artboard 02 for a visitor: the questions, the topic cards, the account and the address', async ({
    page,
  }) => {
    await page.goto('/help');

    await expect(page.getByRole('heading', { level: 1, name: 'Citiți totul înainte de a decide ceva' })).toBeVisible();
    await expect(sectionHeadings(page)).toHaveText([
      'Întrebări de dinainte de înregistrare',
      'Toată biblioteca',
      'Una e să citiți',
      'Întrebați-ne direct',
      FREE_TO_DOWNLOAD,
      NOTHING_ANSWERED,
    ]);
    // The first-report topic's article, its title the question (the task-227 row (3)).
    await expect(
      page.getByRole('region', { name: 'Întrebări de dinainte de înregistrare' }).getByRole('link', { name: ASKS }),
    ).toHaveAttribute('href', '/help/what-the-report-asks');
    await expect(page.getByRole('region', { name: 'Toată biblioteca' }).getByRole('heading', { level: 3 })).toHaveText(
      TOPICS,
    );
    // Support's mailbox, read with no session (row (4)).
    await expect(page.getByRole('link', { name: 'ajutor@easyesg.md' })).toHaveAttribute('href', 'mailto:ajutor@easyesg.md');
    // …and its office hours, in the zone support keeps them in (task 228; row (5)).
    await expect(page.getByRole('region', { name: 'Întrebați-ne direct' })).toContainText('09:00–18:00, ora Chișinăului');
    // The visitor's frame: the band offers sign-in and marks the help centre current, and the footer stands once.
    const banner = page.getByRole('banner');
    await expect(banner.getByRole('link', { name: 'Autentificare' })).toBeVisible();
    await expect(banner.getByRole('link', { name: HELP })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('contentinfo')).toHaveCount(1);
  });

  test('narrows to a topic from its card, then to words, and says when nothing matches', async ({ page }) => {
    await page.goto('/help');
    await page.getByRole('link', { name: 'Cifre, unități, calcule', exact: true }).click();

    // The narrowing is the address, so it can be shared and survives a reload.
    await expect(page).toHaveURL(/[?&]topic=figures-and-calculations(&|$)/);
    await expect(page.getByRole('main').getByRole('heading', { level: 2, name: 'Cifre, unități, calcule' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: new RegExp(ENERGY) })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: new RegExp(ROLES) })).toHaveCount(0);

    // Words, without their marks: *facturile* finds the energy article's title, and nothing else. A GET form.
    await page.getByRole('searchbox', { name: 'Căutați în centrul de ajutor' }).fill('FACTURILE');
    await page.getByRole('button', { name: 'Căutați', exact: true }).click();
    await expect(page).toHaveURL(/[?&]q=FACTURILE(&|$)/);
    const results = page.getByRole('region', { name: '1 articol pentru „FACTURILE”' });
    await expect(results.getByRole('listitem')).toHaveCount(1);
    await expect(results.getByRole('link', { name: new RegExp(ENERGY) })).toHaveAttribute(
      'href',
      '/help/electricity-and-fuel',
    );

    await page.goto('/help?q=nimic-de-gasit');
    // The inventory's empty state: a status region, its title a line of it rather than a heading — one of the column's
    // two since task 232, beside *Nothing here answered it?*'s, so it is named by its words, exactly once.
    await expect(
      page.getByRole('main').getByRole('status').filter({ hasText: 'Niciun articol nu se potrivește' }),
    ).toHaveCount(1);
    await page.getByRole('link', { name: 'Arătați toată biblioteca' }).click();
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByRole('region', { name: 'Toată biblioteca' })).toBeVisible();
  });

  test('records a search once its results have loaded, and what a visitor says nothing answered (the task-232 row)', async ({
    page,
  }) => {
    // Words nobody else searches, so the rows are this run's: a GET form's search is a full load, recorded once.
    await page.goto(`/help?q=${encodeURIComponent(`Căutare ${RUN_PREFIX}`)}`);
    await expect(
      page.getByRole('main').getByRole('status').filter({ hasText: 'Niciun articol nu se potrivește' }),
    ).toHaveCount(1);
    await expect
      .poll(() => helpSearchesEndingWith(RUN_PREFIX), { timeout: 15_000 })
      .toEqual([{ kind: 'search', words: `cautare ${RUN_PREFIX}`, locale: 'ro', matched: 0 }]);

    // *Nothing here answered it?* starts from the search, and records what is sent with nothing naming the visitor.
    const card = page.getByRole('region', { name: NOTHING_ANSWERED });
    const field = card.getByRole('textbox', { name: 'Ce căutați?' });
    await expect(field).toHaveValue(`Căutare ${RUN_PREFIX}`);
    await field.fill(`Factura de energie pe care nu o plătim ${RUN_PREFIX}`);
    // The send is as wide as the form it closes, which is the card's own width (task 287).
    const send = card.getByRole('button', { name: 'Trimiteți' });
    expect((await send.boundingBox())?.width).toBe((await card.locator('form').boundingBox())?.width);
    await send.click();
    await expect(card.getByRole('status')).toContainText('Vă mulțumim');
    await expect(field).toHaveCount(0);
    // The whole of what this run recorded: the search, then the report — nothing else, and nothing twice.
    expect(await helpSearchesEndingWith(RUN_PREFIX)).toEqual([
      { kind: 'search', words: `cautare ${RUN_PREFIX}`, locale: 'ro', matched: 0 },
      { kind: 'report', words: `factura de energie pe care nu o platim ${RUN_PREFIX}`, locale: 'ro', matched: null },
    ]);
  });

  test('offers a member the searches an operator chose, and a prefetch of one records nothing (the task-232 row (5))', async ({
    page,
  }) => {
    const label = `Energie ${RUN_PREFIX}`;
    const kept = await replaceHelpSearchChips('ro', [{ locale: 'ro', words: `energie ${RUN_PREFIX}`, label }]);
    try {
      // A visitor is shown none: artboard 02 draws no chips.
      await page.goto('/help');
      await expect(page.getByText('Alții au căutat')).toHaveCount(0);

      await signedIn(page, 'chips');
      // Asked for before the page loads, since a link in view may be prefetched before it is hovered.
      const prefetched = prefetchOf(page, (url) => url.pathname === '/help' && url.searchParams.get('q') === label);
      await page.goto('/help');
      const chips = page.getByRole('list', { name: 'Alții au căutat' });
      await expect(chips.getByRole('link')).toHaveText([label]);
      // Hovered, the chip's page is prefetched — rendered on the server, mounting nothing — so nothing is recorded. The
      // prefetch is awaited, so the count below is of one that happened rather than of one never made.
      await chips.getByRole('link', { name: label }).hover();
      await prefetched;
      await page.waitForTimeout(2_000);
      expect(await helpSearchesEndingWith(RUN_PREFIX)).not.toContainEqual(
        expect.objectContaining({ words: `energie ${RUN_PREFIX}` }),
      );

      // Pressed, it searches its words as written, and that search is recorded.
      await chips.getByRole('link', { name: label }).click();
      await page.waitForURL((url) => url.searchParams.get('q') === label);
      await expect
        .poll(async () => (await helpSearchesEndingWith(RUN_PREFIX)).filter((row) => row.words === `energie ${RUN_PREFIX}`), {
          timeout: 15_000,
        })
        .toEqual([{ kind: 'search', words: `energie ${RUN_PREFIX}`, locale: 'ro', matched: 0 }]);
    } finally {
      await replaceHelpSearchChips('ro', kept);
    }
  });
});

test.describe('S-32, the platform’s status', () => {
  test('reports to a member what an operator published, its window in Chișinău time, and nothing to a visitor (the task-233 row)', async ({
    page,
  }) => {
    const slot = await snapshotPlatformStatus();
    const message = `Exporturile întârzie ${RUN_PREFIX}.`;
    // Two days on, so the window is still to come and names its day rather than *today*.
    const startsAt = Date.now() + 2 * 86_400_000;
    try {
      await publishPlatformStatus({
        state: 'degraded',
        message: { ro: message },
        maintenance: { startsAt, endsAt: startsAt + 2 * 3_600_000 },
      });

      // Artboard 02 draws no status for a visitor — asked once the visitor's right-hand column has arrived, so the count
      // is of a column that streamed rather than of one not yet there.
      await page.goto('/help');
      await expect(page.getByRole('region', { name: 'Întrebați-ne direct' })).toBeVisible();
      await expect(page.getByRole('region', { name: PLATFORM_STATUS })).toHaveCount(0);

      await signedIn(page, 'status');
      // The api's store polls every five seconds (AD-4), so the publication reaches the page within one poll. Each
      // load is waited on as it streams — a count taken as navigation ends can run before the right-hand column arrives.
      const status = page.getByRole('region', { name: PLATFORM_STATUS });
      await expect(async () => {
        await page.goto('/help');
        await expect(status.getByText(message, { exact: true })).toHaveCount(1, { timeout: 4_000 });
      }).toPass({ timeout: 20_000 });
      await expect(
        status.getByText('Unele servicii merg mai lent decât de obicei sau sunt parțial indisponibile', { exact: true }),
      ).toHaveCount(1);
      // The window as Chișinău's wall clock reads it, whatever zone the server runs in — the caption's second sentence,
      // after the publication's own. A window that crosses midnight, which this one does in the last two hours of the day,
      // names both days and sets its dash between thin spaces, which the page writes as ordinary ones (`lib/date-range.ts`).
      const window = new Intl.DateTimeFormat('ro', STATUS_WINDOW)
        .formatRange(new Date(startsAt), new Date(startsAt + 2 * 3_600_000))
        .replace(/\u2009/gu, ' ');
      const caption = new RegExp(`^Publicat azi la \\d{2}:\\d{2}\\. Mentenanță planificată: ${window.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}, ora Chișinăului\\.$`, 'u');
      await expect(status.getByText(caption)).toHaveCount(1);
    } finally {
      await restoreSlot(slot);
    }
  });
});

test.describe('S-32, the downloads', () => {
  test('offers a visitor the three files by format and saves one, in the help’s language (the task-234 row)', async ({
    page,
  }) => {
    await page.goto('/help');
    const card = page.getByRole('region', { name: FREE_TO_DOWNLOAD });
    await expect(card.getByRole('link')).toHaveText([`${DOWNLOADS[0]}PDF`, `${DOWNLOADS[1]}PDF`, `${DOWNLOADS[2]}XLSX`]);

    // Saved with no session, through the web's own route rather than the pass-through, which would refuse a visitor.
    const saving = page.waitForEvent('download');
    await card.getByRole('link', { name: new RegExp(`^${DOWNLOADS[0]}`, 'u') }).click();
    const saved = await saving;
    expect(saved.suggestedFilename()).toBe('Lista datelor de strâns.pdf');
    const bytes = await readFile((await saved.path()) ?? '');
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(committedDigest({ key: 'data-checklist', locale: 'ro' }));

    // In the help's language: an English reader's help in Russian saves the Russian file, its title marked as Russian.
    await page.goto('/en/help?content=ru');
    const russian = page.getByRole('region', { name: 'Free to download' }).getByRole('link', { name: /^Список данных для сбора/u });
    await expect(russian).toHaveAttribute('href', '/api/v1/content/help/downloads/data-checklist/file?locale=ru');
    await expect(russian.locator('[lang="ru"]')).toHaveText('Список данных для сбора');
  });

  test('offers a member each PDF with its pages, beneath the platform’s status (the task-234 row (5))', async ({ page }) => {
    await signedIn(page, 'downloads');
    await page.goto('/help');
    await expect(page.getByRole('region', { name: TAKE_AWAY }).getByRole('link')).toHaveText([
      `${DOWNLOADS[0]}PDF · 2 p.`,
      `${DOWNLOADS[1]}PDF · 1 p.`,
      `${DOWNLOADS[2]}XLSX`,
    ]);
  });
});

test.describe('S-33, an article', () => {
  test('reads as artboard 03: the trail, the contents leading to each section, the short answer first', async ({ page }) => {
    await page.goto('/help/electricity-and-fuel');

    await expect(page.getByRole('heading', { level: 1, name: ENERGY })).toBeVisible();
    const trail = page.getByRole('navigation', { name: 'Firimituri' });
    await expect(trail.getByRole('link')).toHaveText([HELP, 'Cifre, unități, calcule']);
    // The summary is the short answer, above the sections (the task-227 row (6)).
    await expect(page.getByRole('heading', { level: 2, name: 'Răspunsul pe scurt' })).toBeVisible();
    const contents = page.getByRole('navigation', { name: 'Pe această pagină' });
    await expect(contents).toHaveCount(1);
    await expect(contents.getByRole('link').first()).toHaveText('Răspunsul pe scurt');
    await contents.getByRole('link', { name: 'Factorii folosiți' }).click();
    await expect(page).toHaveURL(/#section-3$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Factorii folosiți' })).toBeInViewport();

    await page.goto('/ru/help/electricity-and-fuel');
    await expect(page.getByRole('heading', { level: 1, name: ENERGY_RU })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    // Written in Russian, so nothing in it is marked as another language.
    await expect(page.getByRole('main').locator('[lang]')).toHaveCount(0);
  });

  test('counts one reading once the page has loaded, and a prefetch of it counts nothing (the task-230 row (2))', async ({
    page,
  }) => {
    const article = 'what-the-report-asks';
    // A visitor's *Asked before signing up* links it — the visitor's topic cards name no articles. Hovering prefetches
    // it, which renders it on the server and mounts nothing.
    const before = (await helpReadingCounts()).get(article) ?? 0;
    // Asked for before the page loads, since a link in view may be prefetched before it is hovered.
    const prefetched = prefetchOf(page, (url) => url.pathname === `/help/${article}`);
    await page.goto('/help');
    const link = page.getByRole('region', { name: 'Întrebări de dinainte de înregistrare' }).locator(`a[href="/help/${article}"]`);
    await expect(link).toHaveCount(1);
    await link.hover();
    // Awaited, so the count below is of a prefetch that happened rather than of one never made.
    await prefetched;
    await page.waitForTimeout(READINGS_WRITTEN_MS);
    expect((await helpReadingCounts()).get(article) ?? 0).toBe(before);

    // Opened, it is read once — and only once, however long the reader stays.
    await page.goto(`/help/${article}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect.poll(async () => (await helpReadingCounts()).get(article) ?? 0, { timeout: 15_000 }).toBe(before + 1);
    await page.waitForTimeout(READINGS_WRITTEN_MS);
    expect((await helpReadingCounts()).get(article) ?? 0).toBe(before + 1);
  });

  test('asks whether it answered, counts one press, locks both answers, and offers support after a no (the task-231 row)', async ({
    page,
  }) => {
    const article = 'locking-a-period';
    const kept = await helpVoteRow(article);
    // Thirty-four votes this month, so the line is drawn from the start — the twentieth is where it begins.
    await setHelpVoteRow(article, { yes: 30, no: 4 });
    try {
      await page.goto(`/help/${article}`);
      const vote = page.getByRole('region', { name: 'Articolul a răspuns la întrebarea dumneavoastră?' });
      await expect(vote.getByText('Luna aceasta, 30 din 34 de răspunsuri au fost „da”')).toBeVisible();
      const yes = vote.getByRole('button', { name: 'Da', exact: true });
      const no = vote.getByRole('button', { name: 'Nu', exact: true });

      await no.click();
      await expect(vote.getByRole('status')).toContainText('Spuneți-ne ce căutați');
      await expect(vote.getByText('Luna aceasta, 30 din 35 de răspunsuri au fost „da”')).toBeVisible();
      await expect(yes).toBeDisabled();
      await expect(no).toBeDisabled();
      expect(await helpVoteRow(article)).toEqual({ yes: 30, no: 5 });

      // Nothing is kept in the browser: a reload asks again (the task-227 row (8)).
      await page.reload();
      await expect(yes).toBeEnabled();
      await expect(no).toBeEnabled();

      await no.click();
      await vote.getByRole('link', { name: 'Scrieți asistenței' }).click();
      await page.waitForURL((url) => url.pathname === '/help/contact');
      expect(await helpVoteRow(article)).toEqual({ yes: 30, no: 6 });
    } finally {
      await setHelpVoteRow(article, kept);
    }
  });

  test('names its place and draws its blocks as artboard 03 does (the task-229 row)', async ({ page }) => {
    await page.goto('/help/electricity-and-fuel');

    // *Applies to*: the module by its code and the report's own name for it, the fields by their labels, the version.
    const applies = page.getByRole('region', { name: 'Se aplică la' });
    await expect(applies).toContainText('B3 · Energie și emisii de gaze cu efect de seră');
    await expect(applies).toContainText('Emisii brute de gaze cu efect de seră din domeniul de aplicare 1');
    await expect(applies).toContainText('Taxonomia VSME 2026-05-01');
    // The meta line: its reading time, and the day it was published — today's, since the suite's stack seeds it.
    const article = page.getByRole('article', { name: ENERGY });
    await expect(article.getByText(/^\d+ min de citit$/)).toBeVisible();
    await expect(article.getByText(/^Actualizat la \d{1,2} \p{L}+ \d{4}$/u)).toBeVisible();
    // A table with its header row, a warning named by its word, and a disclosed row with its one line.
    await expect(article.getByRole('columnheader')).toHaveText(['Ce cere', 'Unde îl găsiți']);
    await expect(article.getByText('Atenție', { exact: true })).toBeVisible();
    await expect(article.locator('summary').filter({ hasText: 'Factorii folosiți' })).toContainText(
      'Cei în vigoare la începutul perioadei, păstrați cu fiecare calcul',
    );
    // *Read next*: each article's module and reading time.
    await expect(page.getByRole('region', { name: 'Citiți în continuare' }).getByRole('link')).toContainText(/Export\s*\d+ min/);
  });

  test('prints the article alone, every disclosed section open, through the browser’s print (the task-229 row (4))', async ({
    page,
  }) => {
    await page.goto('/help/electricity-and-fuel');
    const save = page.getByRole('button', { name: 'Salvați ca PDF' });
    await expect(save).toBeEnabled();
    // The browser's print, observed rather than opened: the dialogue is the browser's, not the page's.
    await page.evaluate(() => {
      (window as unknown as { printed: number }).printed = 0;
      window.print = () => {
        window.dispatchEvent(new Event('beforeprint'));
        (window as unknown as { printed: number }).printed += 1;
      };
    });
    await save.click();
    expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
    const article = page.getByRole('article', { name: ENERGY });
    // Every disclosed section, counted, so the two counts below are of sections that exist rather than of none.
    const sections = await article.locator('details').count();
    expect(sections).toBeGreaterThan(0);
    await expect(article.locator('details[open]')).toHaveCount(sections);
    // Once printed, the sections it opened are closed again.
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(article.locator('details:not([open])')).toHaveCount(sections);

    await page.emulateMedia({ media: 'print' });
    await expect(article).toBeVisible();
    for (const hidden of [page.getByRole('banner'), page.getByRole('navigation', { name: 'Pe această pagină' }), save]) {
      await expect(hidden).toBeHidden();
    }
  });

  test('reads in the help’s language the address chose, marked as written in it (the task-227 row (2))', async ({
    page,
  }) => {
    await page.goto('/help/electricity-and-fuel');
    await page.getByRole('link', { name: 'Русский' }).click();

    await expect(page).toHaveURL(/[?&]content=ru(&|$)/);
    const title = page.getByRole('heading', { level: 1, name: ENERGY_RU });
    await expect(title).toHaveAttribute('lang', 'ru');
    // The page's own words stay the page's: the interface is Romanian.
    await expect(page.locator('html')).toHaveAttribute('lang', 'ro');
    await expect(page.getByRole('heading', { level: 2, name: 'Răspunsul pe scurt' })).toBeVisible();
  });

  test('that the library does not hold answers the not-found surface', async ({ page }) => {
    const response = await page.goto('/help/oarecare-articol');

    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Această adresă nu există' })).toBeVisible();
  });
});

test.describe('S-32 and S-33, help that knows the work (task 235)', () => {
  test('names the draft it was opened from, opens the article’s unanswered field, and keeps a saved article', async ({
    page,
  }) => {
    const { organizationId } = await signedIn(page, 'work');
    const entity = `${RUN_PREFIX}-brutaria`;
    const reportId = await seedReport({ organizationId, name: entity });

    // Opened from B3's step, the band's *Help centre* carries the step's path (the task-235 row (1)).
    await page.goto(`/reports/${reportId}/B3`);
    await page.getByRole('banner').getByRole('link', { name: HELP }).click();
    await page.waitForURL((url) => url.pathname === '/help' && url.searchParams.get('from') === `/reports/${reportId}/B3`);

    // Artboard 01's contextual card leads the main column: the module as S-07 names it, the entity and the year, the
    // way back to the step, and the one seeded article about B3 (rows (2), (3)). Nothing saved yet, so no *Saved*.
    const draft = page.getByRole('region', { name: 'Pentru că aveți o ciornă deschisă' });
    await expect(draft).toContainText(`B3 — Energie și emisii${entity}2026`);
    await expect(draft.getByRole('link', { name: 'Înapoi la B3' })).toHaveAttribute('href', `/reports/${reportId}/B3`);
    await expect(draft.getByRole('listitem')).toHaveCount(1);
    await expect(sectionHeadings(page).first()).toHaveText('Pentru că aveți o ciornă deschisă');
    await expect(page.getByRole('region', { name: 'Salvate' })).toHaveCount(0);

    // The article keeps the origin, and its card opens the first of its fields B3 leaves unanswered (row (4)).
    await draft.getByRole('link', { name: new RegExp(ENERGY, 'u') }).click();
    await page.waitForURL((url) => url.pathname === '/help/electricity-and-fuel' && url.searchParams.has('from'));
    const apply = page.getByRole('region', { name: 'Aplicați în raportul dumneavoastră' });
    await expect(apply).toContainText(`${entity}2026`);
    await expect(apply.getByText(/^B3 · .+: încă fără răspuns$/u)).toHaveCount(1);
    await expect(apply.getByRole('link', { name: 'Deschideți câmpul în B3' })).toHaveAttribute(
      'href',
      `/reports/${reportId}/B3#disclosure-GrossScope1GreenhouseGasEmissions--0`,
    );

    // Saved for the account, through the form's action, and S-32 lists it beneath the draft (rows (5), (6)).
    await apply.getByRole('button', { name: 'Salvați articolul pentru mai târziu' }).click();
    await expect(apply.getByText('Salvat în contul dumneavoastră')).toBeVisible();
    // The trail leads back with the origin, so the draft is still named (row (1)).
    await page.getByRole('navigation', { name: 'Firimituri' }).getByRole('link', { name: HELP }).click();
    await page.waitForURL((url) => url.pathname === '/help' && url.searchParams.has('from'));
    await expect(sectionHeadings(page).nth(1)).toHaveText('Salvate');
    await expect(page.getByRole('region', { name: 'Salvate' }).getByRole('link')).toHaveText([new RegExp(ENERGY, 'u')]);

    // Unsaved from S-33, the group goes.
    await page.getByRole('region', { name: 'Salvate' }).getByRole('link').click();
    await page.getByRole('button', { name: 'Eliminați din salvate' }).click();
    await expect(page.getByRole('button', { name: 'Salvați articolul pentru mai târziu' })).toBeVisible();

    // And the field's address lands on the step.
    await page.getByRole('link', { name: 'Deschideți câmpul în B3' }).click();
    await page.waitForURL(`**/reports/${reportId}/B3#disclosure-GrossScope1GreenhouseGasEmissions--0`);
  });
});

test.describe('S-34, writing to support', () => {
  test('a visitor gives a name and an address, and is given the request’s reference', async ({ page }) => {
    const email = `${RUN_PREFIX}-visitor@example.md`;
    const hours = [await replyHourInChisinau()];
    await page.goto('/help/contact');

    // Nothing filled: the form refuses on the page, and sends nothing.
    await page.getByRole('button', { name: 'Trimiteți asistenței' }).click();
    await expect(page.getByText('Câteva câmpuri au nevoie de atenție înainte de a putea trimite cererea')).toBeVisible();
    // The card's foot names where it goes: support's mailbox, read with no session (the task-227 row (4)).
    await expect(page.getByText('Se trimite la ajutor@easyesg.md.', { exact: false })).toBeVisible();
    expect(await supportRequestsFrom(email)).toEqual([]);
    // The column leads with when a reply can be expected if sent now — the api's count of working hours in Chișinău,
    // rounded up to the hour (task 228; row (5)) — and the office hours beneath.
    const reply = page.getByRole('region', { name: 'Când primiți răspuns' });
    await expect(reply).toContainText(
      /Asistența răspunde în cel mult o zi lucrătoare\. Trimisă acum, cererea dumneavoastră primește răspuns (astăzi|mâine|până)[ ,].*la ora \d{2}:00\./,
    );
    // The hour is the api's, read as Chișinău's clock reads it — asked of the api either side of the page's own read, so
    // an hour that turns between them still names one of the two.
    hours.push(await replyHourInChisinau());
    const said = (await reply.textContent()) ?? '';
    expect(hours.some((hour) => said.includes(`la ora ${hour}.`))).toBe(true);
    await expect(reply.getByRole('definition')).toContainText('09:00–18:00');

    await page.getByRole('radio', { name: 'Exporturi și transmiterea raportului' }).check();
    await page.getByLabel('Întrebarea dumneavoastră').fill('Raportul nu se descarcă în Excel.');
    await choose(page, { field: 'Răspundeți-mi în', option: 'Rusă' });
    await page.getByLabel('Numele dumneavoastră').fill('Ion Rusu');
    await page.getByLabel('Adresa de e-mail pentru răspuns').fill(email);
    await page.getByRole('button', { name: 'Trimiteți asistenței' }).click();

    await expect(page.getByText('Cererea a fost trimisă')).toBeVisible();
    const [stored] = await supportRequestsFrom(email);
    expect(stored).toMatchObject({
      sender_name: 'Ion Rusu',
      organization_name: null,
      topic: 'exports',
      reply_locale: 'ru',
      question: 'Raportul nu se descarcă în Excel.',
    });
    // The reference on screen is the one recorded, which is what a reader quotes when they write again.
    expect(stored.reference).toMatch(/^SR-\d{6,}$/u);
    await expect(page.getByText(`Referința ei este ${stored.reference}.`, { exact: false })).toBeVisible();
  });

  test('a member is named from the account, under the global tier, and help opens every chrome’s actions', async ({
    page,
  }) => {
    // UX-109 before the session: help is the first action in the identity header and in the public band.
    await page.goto('/sign-in');
    expect((await bannerLinks(page.getByRole('banner')))[1]).toBe(HELP);
    await page.goto('/legal/terms');
    expect((await bannerLinks(page.getByRole('banner')))[1]).toBe(HELP);

    const { email, organizationName } = await signedIn(page, 'member');
    // …and in the global tier, after the brand.
    expect((await bannerLinks(page.getByRole('banner')))[1]).toBe(HELP);

    await page.getByRole('banner').getByRole('link', { name: HELP }).click();
    // It carries the screen it was pressed on (task 235's row (1)).
    await page.waitForURL((url) => url.pathname === '/help' && url.searchParams.get('from') === '/home');
    // Artboard 01: the library greets the member by name under the global and workspace tiers, help marked current.
    await expect(page.getByRole('heading', { level: 1, name: `Cu ce vă putem ajuta, ${REGISTERED_DISPLAY_NAME}?` })).toBeVisible();
    // S-33's journeys above have read articles, so *Asked most this month* is drawn beneath the topics (task 230).
    await expect(sectionHeadings(page)).toHaveText([
      'Răsfoiți după ce aveți de făcut',
      ASKED_MOST,
      'Întrebați o persoană',
      // An Organization Administrator may let support see the report they name (task 238).
      'Lăsați echipa de suport să vadă ce vedeți',
      PLATFORM_STATUS,
      TAKE_AWAY,
      NOTHING_ANSWERED,
    ]);
    // The seeded status, which no operator has published over (task 233): the state's words, and when it was published.
    const status = page.getByRole('region', { name: PLATFORM_STATUS });
    await expect(status.getByText('Toate serviciile funcționează normal', { exact: true })).toHaveCount(1);
    await expect(status.getByText(/^Publicat (azi la \d{2}:\d{2}|pe \d{1,2} \p{L}+)\.$/u)).toHaveCount(1);
    await expect(page.getByRole('region', { name: 'Răsfoiți după ce aveți de făcut' }).getByRole('heading', { level: 3 })).toHaveText(
      TOPICS,
    );
    // At most five, ranked as the readings over thirty days rank them, most first (the task-230 row (3)).
    const ranked = await page
      .getByRole('region', { name: ASKED_MOST })
      .getByRole('listitem')
      .locator('a')
      .evaluateAll((links) =>
        // The key alone: since task 235 a member's links carry where the help was opened from.
        links.map((link) => link.getAttribute('href')?.replace(/^\/help\//, '').replace(/\?.*$/, '') ?? ''),
      );
    const counted = await helpReadingCounts();
    // Exactly as many as were read in the thirty days, up to five — the suite runs on one worker, so nothing reads
    // between the page's ranking and this count. At least one: S-33's journeys above read articles.
    const read = [...counted.values()].filter((count) => count > 0).length;
    expect(read).toBeGreaterThan(0);
    expect(ranked).toHaveLength(Math.min(5, read));
    const readings = ranked.map((key) => counted.get(key) ?? 0);
    expect(readings.every((count) => count > 0)).toBe(true);
    expect(readings).toEqual([...readings].sort((a, b) => b - a));
    await expect(accountTrigger(page, { email })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Secțiunile organizației' })).toBeVisible();
    await expect(page.getByRole('banner').getByRole('link', { name: HELP })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('contentinfo')).toHaveCount(0);
    // What support promises, from the support channel (task 228; the task-227 row (5)): the seeded nine working hours are
    // one working day of its hours, which the card gives beneath *Write to support*.
    const ask = page.getByRole('region', { name: 'Întrebați o persoană' });
    await expect(ask).toContainText('Asistența răspunde în cel mult o zi lucrătoare');
    await expect(ask.getByRole('term')).toHaveText('Program, ora Chișinăului');
    await expect(ask.getByRole('definition')).toContainText('09:00–18:00');

    // The help's language, chosen apart from the interface's (the task-227 row (2)).
    await page.getByRole('link', { name: 'Русский' }).click();
    await expect(page).toHaveURL(/[?&]content=ru(&|$)/);
    await expect(page.getByText('Interfața rămâne în limba română')).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Цифры, единицы, расчёты' }).locator('xpath=ancestor::*[@lang][1]')).toHaveAttribute(
      'lang',
      'ru',
    );

    await page.getByRole('main').getByRole('link', { name: 'Scrieți asistenței' }).click();
    // The origin travels to S-34 too (task 236), as every link inside the help carries it.
    await page.waitForURL((url) => url.pathname === '/help/contact' && url.searchParams.get('from') === '/home');
    const known = page.getByRole('region', { name: KNOWN });
    await expect(known).toContainText(REGISTERED_DISPLAY_NAME);
    await expect(known).toContainText(email);
    await expect(known).toContainText(organizationName);
    // What travels for every member since task 236 (row (2)): the role, the interface's language and the browser.
    await expect(known).toContainText('RolAdministrator al organizației');
    await expect(known).toContainText('InterfațăRomână');
    await expect(known).toContainText(/BrowserChrome \d+/u);
    await expect(page.getByLabel('Numele dumneavoastră')).toHaveCount(0);

    await page.getByRole('radio', { name: 'Utilizatori și acces' }).check();
    await page.getByLabel('Întrebarea dumneavoastră').fill('Nu pot invita un coleg.');
    await page.getByRole('button', { name: 'Trimiteți asistenței' }).click();

    await expect(page.getByText('Cererea a fost trimisă')).toBeVisible();
    expect(await supportRequestsFrom(email)).toEqual([
      expect.objectContaining({
        sender_name: REGISTERED_DISPLAY_NAME,
        organization_name: organizationName,
        topic: 'access',
        reply_locale: 'ro',
        report_entity_name: null,
        member_role: 'organization_administrator',
        interface_locale: 'ro',
        browser: expect.stringMatching(/^Chrome \d+ · \S+/u),
      }),
    ]);
  });

  test('a member finds the requests they sent beside the form, and support’s mark on each (task 239)', async ({ page }) => {
    const { email } = await signedIn(page, 'earlier');

    // Nothing sent yet: neither the bar's link nor the card.
    await page.goto('/help/contact');
    await expect(page.getByRole('heading', { level: 1, name: 'Scrieți asistenței' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Cererile dumneavoastră anterioare/u })).toHaveCount(0);

    await page.getByRole('radio', { name: 'Exporturi și transmiterea raportului' }).check();
    await page.getByLabel('Întrebarea dumneavoastră').fill('Exportul în rusă nu are traducerea.\nAm încercat de două ori.');
    await page.getByRole('button', { name: 'Trimiteți asistenței' }).click();
    await expect(page.getByText('Cererea a fost trimisă')).toBeVisible();

    // Its first line, with support — and the bar leads to the card.
    await page.goto('/help/contact');
    await page.getByRole('link', { name: 'Cererile dumneavoastră anterioare (1)' }).click();
    await expect(page).toHaveURL(/#contact-earlier$/u);
    const earlier = page.getByRole('region', { name: 'Cererile dumneavoastră anterioare' });
    await expect(earlier.getByRole('listitem')).toHaveCount(1);
    await expect(earlier.getByRole('listitem')).toContainText('Exportul în rusă nu are traducerea.');
    await expect(earlier.getByRole('listitem')).not.toContainText('Am încercat');
    await expect(earlier.getByText('La asistență', { exact: true })).toBeVisible();
    await expect(earlier.getByText(/^Astăzi · \d{2}:\d{2}$/u)).toBeVisible();

    // An operator's mark reaches the sender's next read.
    await markSupportRequestsFrom({ email, status: 'answered' });
    await page.reload();
    await expect(earlier.getByText('Cu răspuns', { exact: true })).toBeVisible();
  });

  test('a member names the report it was opened from, and a question kept in the browser survives until it is sent (task 236)', async ({
    page,
  }) => {
    const { email, organizationId } = await signedIn(page, 'context');
    const entity = `${RUN_PREFIX}-moara`;
    const reportId = await seedReport({ organizationId, name: entity });

    // Opened from B3's step, the form starts from that report and section (row (1)) …
    await page.goto(`/help/contact?from=${encodeURIComponent(`/reports/${reportId}/B3`)}`);
    await expect(page.getByRole('combobox', { name: 'Raport' })).toHaveText(`${entity} · 2026`);
    await expect(page.getByRole('combobox', { name: 'Secțiune' })).toHaveText('B3 · Energie și emisii');
    // … and sets out what will travel with it, the report's versions included (rows (2), (3)).
    const known = page.getByRole('region', { name: KNOWN });
    await expect(known).toContainText(`Raport${entity} · 2026`);
    await expect(known).toContainText('Versiunea taxonomiei2026-05-01');
    // The factor set's label, read off the page so the record can be held to it below.
    const factorSetFact = known
      .locator('div')
      .filter({ has: page.getByRole('term').filter({ hasText: 'Set de factori' }) })
      .getByRole('definition');
    const factorSet = ((await factorSetFact.textContent()) ?? '').trim();
    expect(factorSet).not.toBe('');

    // *While you write* matches the library once the question says enough (row (5)), and links into the help.
    await page.getByRole('radio', { name: 'O cifră sau o întrebare dintr-un modul' }).check();
    await page.getByLabel('Întrebarea dumneavoastră').fill(QUESTION);
    const matched = page.getByRole('region', { name: 'În timp ce scrieți' });
    await expect(matched.getByRole('link', { name: ENERGY })).toHaveAttribute('href', new RegExp(`^/help/[^?]+\\?from=`, 'u'));

    // Kept in the browser as it is written: a reload brings it back, said so (row (4)).
    await page.reload();
    await expect(page.getByLabel('Întrebarea dumneavoastră')).toHaveValue(QUESTION);
    await expect(page.getByText('Cererea netrimisă a fost restabilită așa cum ați lăsat-o.')).toBeVisible();
    await page.getByRole('button', { name: 'Salvați ca ciornă' }).click();
    await expect(page.getByText(/^Ciorna a fost salvată în acest browser\./u)).toBeVisible();

    await page.getByRole('button', { name: 'Trimiteți asistenței' }).click();
    await expect(page.getByText('Cererea a fost trimisă')).toBeVisible();
    // The sender's copy is named on screen (row (6)).
    await expect(page.getByText(`O copie este în drum spre ${email}`, { exact: false })).toBeVisible();
    const [stored] = await supportRequestsFrom(email);
    expect(stored).toMatchObject({
      topic: 'reporting',
      question: QUESTION,
      report_entity_name: entity,
      report_fiscal_year: 2026,
      taxonomy_version: '2026-05-01',
      module_key: 'B3',
      member_role: 'organization_administrator',
      interface_locale: 'ro',
    });
    // What the page set out is what was recorded.
    expect(stored.factor_set).toBe(factorSet);
    await expect(known).toHaveCount(0);

    // Sent, the draft is gone: the form opens empty again.
    await page.goto('/help/contact');
    await expect(page.getByLabel('Întrebarea dumneavoastră')).toHaveValue('');
    await expect(page.getByText('Cererea netrimisă a fost restabilită așa cum ați lăsat-o.')).toHaveCount(0);
  });

  test('a member attaches files judged by their bytes, and is told they are checked before support opens them (task 237)', async ({
    page,
  }) => {
    const { email } = await signedIn(page, 'files');
    const consumption = Buffer.from('luna;kWh\nianuarie;1200\n');
    await page.goto('/help/contact');
    // The control as artboard 04 draws it: the hint beside the action (row (8)).
    const attach = page.getByRole('button', { name: 'Atașează un fișier' });
    await expect(attach).toBeVisible();
    await expect(page.getByText('Capturile de ecran și fișierele ajută. PDF, imagini sau tabele, până la 20 MB.')).toBeVisible();

    // Chosen together: a spreadsheet, and a program named as an invoice — refused by its bytes, the other still added.
    await page.locator('input[type="file"]').setInputFiles([
      { name: 'consum.csv', mimeType: 'text/csv', buffer: consumption },
      { name: 'factura.pdf', mimeType: 'application/pdf', buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00]) },
    ]);
    // Inside `<main>`: Next's route announcer is an alert of its own, outside it.
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(
      'factura.pdf nu a fost adăugat: atașați un PDF, o imagine (PNG, JPEG, WebP) sau un tabel (XLSX, XLS, ODS, CSV).',
    );
    const files = page.getByRole('list', { name: 'Fișiere atașate' });
    await expect(files.getByRole('listitem')).toHaveCount(1);
    await expect(files.getByRole('listitem')).toContainText('consum.csv');
    await expect(files.getByRole('listitem')).toContainText('1 KB · elimină');
    await expect(files.getByRole('button', { name: 'Elimină consum.csv' })).toBeVisible();

    await page.getByRole('radio', { name: 'O cifră sau o întrebare dintr-un modul' }).check();
    await page.getByLabel('Întrebarea dumneavoastră').fill('Consumul lunar este în fișierul atașat.');
    await page.getByRole('button', { name: 'Trimiteți asistenței' }).click();

    await expect(page.getByText('Cererea a fost trimisă')).toBeVisible();
    await expect(page.getByText(/^Verificăm fișierele atașate de programe malițioase/u)).toBeVisible();
    // Recorded alone, the refused file never having left the browser, and judged by the worker this run starts. The
    // verdict is waited for: read once, it was `pending` or `clean` by whichever came first (task 298).
    await expect
      .poll(() => supportAttachmentsFrom(email), { timeout: 30_000 })
      .toEqual([{ file_name: 'consum.csv', kind: 'csv', byte_size: consumption.length, verdict: 'clean' }]);
  });
});
