import { expect, test, type Page } from '../support/test';
import {
  cleanupAccounts,
  cleanupOrganizations,
  grantMembership,
  issueInvitation,
  seedOpenPeriod,
  seedReport,
  verificationTokenFor,
} from './support/db';
import { confirmFromAnotherDevice } from './support/session';

/**
 * S-05 in a real browser (UC-16, UC-67; FR-12, FR-23; task 30.5).
 *
 * **What a browser proves here is mostly what the screen refuses to say.** The membership list
 * states where the reader belongs without offering to switch (OQ-6 gives switching to task 83's
 * global tier), an edited `?joined=` announces nothing, and a viewer is offered no write. Each of
 * those is a sentence that would read as plausible if it were wrong.
 *
 * **Task 32.4 adds the one claim only a browser spans**: a period nobody has opened a report
 * against reaches the screen as a row with an action. That is FR-23's own sentence — *every entity
 * **and period*** — and it is a claim about a widened route, a Server Component read and a rendered
 * list at once. The rules over those rows are `overview.spec.ts`'s: the standing, the ordering and
 * the zone-aware deadline are pure, and every branch is asserted there rather than through this
 * slower surface.
 *
 * The arrival sentence's happy path is `invitation.spec.ts`'s, where the grant actually happens.
 */
const RUN_PREFIX = `e2e-web-home-${process.pid}-${Date.now()}`;
const addressFor = (label: string) => `${RUN_PREFIX}-${label}@example.md`;
const PASSWORD = 'Parola123!';

const organizations: string[] = [];

test.afterAll(async () => {
  await cleanupOrganizations(organizations);
  await cleanupAccounts(RUN_PREFIX);
});

/**
 * Signs a fresh account in and answers the organization it belongs to.
 *
 * **An object, because the two strings it answers are both organization-shaped ids and both
 * `string`** — the root file's rule about adjacent same-typed values, applied to a return rather
 * than to a call. It answered the email before task 32.4 and no caller read it.
 */
async function signedIn(
  page: Page,
  label: string,
  options: {
    readonly extraOrganizations?: number;
    readonly role?: 'editor' | 'viewer';
    /** The organization S-37 is answered with when there are several — the primary one unless named. */
    readonly choosing?: string;
  } = {},
): Promise<{ readonly email: string; readonly organizationId: string }> {
  const { extraOrganizations = 0, role, choosing = `${RUN_PREFIX}-${label}` } = options;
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

  const organizationId = await grantMembership({
    email,
    organizationName: `${RUN_PREFIX}-${label}`,
    ...(role ? { role } : {}),
  });
  organizations.push(organizationId);
  for (let extra = 0; extra < extraOrganizations; extra += 1) {
    organizations.push(
      await grantMembership({ email, organizationName: `${RUN_PREFIX}-${label}-${extra}` }),
    );
  }

  await page.goto('/sign-in');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Intrați în cont' }).click();
  // **Wait for §4.3's branch to land before returning.** Not optional, and the trap
  // `users-access.spec.ts` documents: a `goto` issued before the redirect settles races the session
  // cookie, so the request arrives without one and the closed-by-default gate correctly bounces it
  // to sign-in. One membership lands on `/home`; several land on S-37 since task 83.3, where the
  // primary organization is chosen unless the caller names another — the one every other caller reads.
  if (extraOrganizations > 0) {
    await page.waitForURL('**/choose-organization');
    await page
      .getByRole('main')
      .getByRole('button')
      .filter({ has: page.getByText(choosing, { exact: true }) })
      .click();
  }
  await page.waitForURL('**/home');
  return { email, organizationId };
}

test('the home greets the reader and states the organization and role (UX-137, UX-2, UC-16)', async ({
  page,
}) => {
  await signedIn(page, 'single');

  // **The heading is the reader again since task 140**, which is the artboard's own anatomy: the
  // greeting over the organization. It named the organization from task 30.5 until OQ-16's name
  // half closed, because registration collected nothing to greet anybody by — `signedIn` fills
  // *Ana Popescu* on S-01, so this is UX-137's derivation end to end rather than a fixture.
  //
  // The salutation is plain rather than time-of-day, and the clock is the whole reason: a Server
  // Component cannot know the reader's local hour. That is task 30.5's second condition, not a half
  // of OQ-16 — which asks about the register's name field and its consent checkbox and nothing
  // about a clock.
  await expect(
    page.getByRole('heading', { name: 'Bine ați venit, Ana Popescu', level: 1 }),
  ).toBeVisible();

  // The organization is the tagline, and asserting the WHOLE line is what replaced a
  // `getByText(role).first()` — the role also appears in the membership list below, and `.first()`
  // was the only record of that ambiguity. Scoped to the `hgroup`, the count is exact.
  await expect(page.locator('hgroup p')).toHaveText(
    `${RUN_PREFIX}-single · Administrator al organizației`,
  );

  // §4.6's first-use state: an organization with nothing yet is taught what a report is and offered the one act that
  // starts it (task 312), beside the heading's own way to the same page.
  await expect(page.getByText('Încă nu aveți niciun raport')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Începeți primul raport' })).toHaveAttribute('href', '/reports/new');
  await expect(page.getByRole('link', { name: 'Raport nou' })).toHaveAttribute('href', '/reports/new');
});

test('the membership list states where the reader belongs, and which is active', async ({
  page,
}) => {
  // Several memberships reach S-05 only once one is chosen (UX-2 makes the choice deliberate; S-37
  // asks for it since task 83.3), so the list states both and marks the one the session chose — the
  // `active` the api resolves, drawn in words beside the chip (UX-102).
  // The organization chosen is the list's second row, so the row marked is the choice and not the first row —
  // a tier that marked row 0 would pass a choice of the organization that sorts first.
  await signedIn(page, 'several', { extraOrganizations: 1, choosing: `${RUN_PREFIX}-several-0` });

  // Scoped to the list rather than the page: the band and the heading name the chosen organization too.
  const list = page.getByRole('list').filter({ hasText: `${RUN_PREFIX}-several` });
  const row = (name: string) =>
    list.getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) });
  await expect(row(`${RUN_PREFIX}-several-0`)).toContainText('Activă acum');
  await expect(row(`${RUN_PREFIX}-several`)).toBeVisible();
  await expect(row(`${RUN_PREFIX}-several`)).not.toContainText('Activă acum');
});

test('an edited ?joined= announces nothing', async ({ page }) => {
  await signedIn(page, 'edited');

  await page.goto('/home?joined=congratulations');
  // The parameter arrives through the address bar. A home that announced access to somebody who
  // typed it would be stating something the product never decided.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Ați primit acces')).toHaveCount(0);
});

test('the screen is live in all three locales', async ({ page }) => {
  const { organizationId } = await signedIn(page, 'locales');
  await seedReport({ organizationId, name: `${RUN_PREFIX}-locales-Brutăria` });

  // The two regions that always render once a filing exists, in each locale's own words. Separately
  // authored, never machine-translated — a catalogue edit here is what this assertion holds.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ce necesită atenție' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cum stau lucrurile' })).toBeVisible();
  await page.goto('/en/home');
  // The artboard's own words since task 255, in the locale it is drawn in.
  await expect(page.getByRole('heading', { name: 'Needs your attention' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'The state of everything' })).toBeVisible();
  await page.goto('/ru/home');
  await expect(page.getByRole('heading', { name: 'Что требует внимания' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Как обстоят дела' })).toBeVisible();
});

/**
 * **FR-23's own sentence, and the claim no unit spec spans.** A period nobody has opened a report
 * against is invisible to `GET /reports` by construction, so this row exists only because task
 * 32.4 widened `GET /periods` — the read, the Server Component and the rendered list all have to
 * be right for it to appear, and each of them looks correct on its own if it is wrong.
 */
test('a period nobody has started is a row with an action (UC-67, FR-23)', async ({ page }) => {
  const { organizationId } = await signedIn(page, 'unstarted');
  await seedOpenPeriod({ organizationId, name: `${RUN_PREFIX}-Moara`, fiscalYear: 2025 });

  await page.reload();
  const rows = page.getByRole('listitem').filter({ hasText: `${RUN_PREFIX}-Moara` });

  // **Exactly two, and the count is the assertion rather than a `.first()`.** One unstarted filing
  // answers two of UX-6's three questions — *what needs my attention* and *what is the state of
  // everything* — so two rows is the design; one would mean a region did not render and three would
  // mean the resume region had grown a copy of the row, which UX-6's *"reduces to one resumable
  // report"* rules out. The root file's rule: a locator that works around an ambiguity is that
  // ambiguity's only record.
  await expect(rows).toHaveCount(2);
  // **Each region says it in its own shape since task 255, and each is counted once.** The attention item is a
  // sentence about the period, the table's row carries the standing's chip — the artboard's two anatomies — so a
  // region that dropped the filing, or a chip leaking into the attention list, changes a count here.
  await expect(rows.getByText('perioada 2025 nu are încă un raport')).toHaveCount(1);
  await expect(rows.getByText('Neînceput')).toHaveCount(1);
  // The creation flow, with the company and the year already chosen, from both — one rule (`filingStepOf`) in two places. A row
  // whose action pointed at the bare creation screen would make the reader re-answer a question this row knows. The
  // table's is a button in a column of them since task 288, so it is named for its filing where the sentence's is not.
  const inSentence = rows.getByRole('link', { name: 'Începeți raportul', exact: true });
  const inTable = rows.getByRole('link', { name: `Începeți raportul ${RUN_PREFIX}-Moara · 2025`, exact: true });
  await expect(inSentence).toHaveCount(1);
  await expect(inTable).toHaveText('Începeți');
  for (const way of [inSentence, inTable]) await expect(way).toHaveAttribute('href', /\/reports\/new\?entity=[0-9a-f-]+&year=2025$/u);
  // And the heading's own way in (task 255), which knows no entity, for a member who may write.
  await expect(page.getByRole('link', { name: 'Raport nou' })).toHaveCount(1);
});

/**
 * *Where did I leave off*, and the deadline marker — the two things UX-6 asks for that no other
 * screen carries. The overdue state is reachable in a browser only because the fixture can set a
 * due date; before task 32.4 it could not.
 */
test('names the report to resume and marks a deadline that has passed', async ({ page }) => {
  const { organizationId } = await signedIn(page, 'resume');
  await seedReport({
    organizationId,
    name: `${RUN_PREFIX}-Brutăria`,
    fiscalYear: 2024,
    // Comfortably past, so the assertion does not depend on the day this suite runs.
    dueDate: '2025-04-30',
  });

  await page.reload();
  // The resume card (task 255): the report by its own title, its modules one by one, and the way back to where work
  // stopped — not a fourth copy of the row. Nothing is answered, so the report starts with B1, which is where the
  // report's own address would land too (`resumeModule`).
  await expect(page.getByRole('heading', { name: 'Unde ați rămas' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'VSME 2024 — Modulul de bază', level: 3 })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Modulele raportului' }).getByRole('listitem')).toHaveCount(11);
  await expect(page.getByRole('link', { name: 'Continuați B1' })).toHaveCount(1);
  // **Four places name the filing, each answering a different question**: the attention item, the resume card's
  // line, the table's row, and the rail's deadline card — whose only date has passed, so it names that one.
  await expect(page.getByText(`${RUN_PREFIX}-Brutăria`)).toHaveCount(4);
  // The passed deadline, stated once in each list's own shape — the attention item's sentence and the table's chip —
  // which is the one thing on this screen that has to stand out.
  await expect(page.getByText('termenul pentru 2024 a expirat')).toHaveCount(1);
  await expect(page.getByText('Termen depășit')).toHaveCount(1);
});

/**
 * FR-25's clause, applied to this screen: *a view-only member sees the same entries and no edit
 * affordances*. The row still renders — a viewer's whole job is seeing where things stand.
 */
test('offers a viewer no way to start a report', async ({ page }) => {
  const { organizationId } = await signedIn(page, 'viewer', { role: 'viewer' });
  await seedOpenPeriod({ organizationId, name: `${RUN_PREFIX}-Vizitator` });

  await page.reload();
  await expect(page.getByText(`${RUN_PREFIX}-Vizitator`)).toHaveCount(2);
  await expect(page.getByRole('link', { name: /^Începeți raportul/u })).toHaveCount(0);
  // Nor the heading's *New report* (task 255), the same write from a place that knows no entity.
  await expect(page.getByRole('link', { name: 'Raport nou' })).toHaveCount(0);
});

/**
 * The artboard's third attention item (task 255): an invitation nobody has accepted, on an Organization
 * Administrator's list, leading to S-16 opened on that one address — and never on a member's who does not administer,
 * since the api refuses them the read and the screen does not make it for them.
 */
test('tells an administrator who has not accepted an invitation, and no one else', async ({ page }) => {
  const { organizationId } = await signedIn(page, 'inviting');
  await seedOpenPeriod({ organizationId, name: `${RUN_PREFIX}-Invitatii` });
  const invited = addressFor('invited-colleague');
  await issueInvitation({ organizationId, email: invited });

  await page.reload();
  const item = page.getByRole('listitem').filter({ hasText: invited });
  await expect(item).toHaveCount(1);
  await expect(item.getByText('nu a acceptat încă invitația')).toHaveCount(1);
  const way = item.getByRole('link', { name: 'Retrimiteți sau retrageți' });
  await expect(way).toHaveAttribute('href', `/organization/users?q=${encodeURIComponent(invited)}`);
});

test('shows an editor no invitations at all', async ({ page }) => {
  const { organizationId } = await signedIn(page, 'inviting-editor', { role: 'editor' });
  await seedOpenPeriod({ organizationId, name: `${RUN_PREFIX}-InvitatiiEditor` });
  await issueInvitation({ organizationId, email: addressFor('invited-by-someone-else') });

  await page.reload();
  await expect(page.getByText(addressFor('invited-by-someone-else'))).toHaveCount(0);
  // Not a failed read either: an editor is never asked, so there is nothing to say could not be checked.
  await expect(page.getByText('Invitațiile în așteptare nu au putut fi verificate')).toHaveCount(0);
});

/**
 * FR-23 AC-9 and `architecture.md` §12.5.6's task-187 row: an archived entity's periods stay in the table and ask for
 * nothing — no attention row, no deadline, no resuming — and a row that would offer to start a report names the archive
 * instead, as a locked one names its lock (UX-13). Each filing below is one an active entity's would answer the other
 * way: unstarted with its deadline gone, and a report in progress.
 */
test('an archived entity’s periods stay listed, ask for nothing, and say why (task 187)', async ({ page }) => {
  const { organizationId } = await signedIn(page, 'archived');
  await seedOpenPeriod({
    organizationId,
    name: `${RUN_PREFIX}-Veche`,
    fiscalYear: 2025,
    dueDate: '2025-04-30',
    archived: true,
  });
  await seedReport({ organizationId, name: `${RUN_PREFIX}-Arhiva`, fiscalYear: 2024, archived: true });

  await page.reload();
  // **One row each, and the count is the assertion**: an active entity's unstarted filing is two (the case above), one
  // per list, so a second row here would be the attention list keeping it.
  const unstarted = page.getByRole('listitem').filter({ hasText: `${RUN_PREFIX}-Veche` });
  await expect(unstarted).toHaveCount(1);
  await expect(unstarted.getByText('Entitate arhivată')).toHaveCount(1);
  await expect(unstarted.getByRole('link', { name: /^Începeți raportul/u })).toHaveCount(0);
  await expect(page.getByText('Termen depășit')).toHaveCount(0);
  await expect(page.getByText('Nimic în așteptare')).toBeVisible();

  // The report still opens from its row, and is not offered as where the reader left off.
  const started = page.getByRole('listitem').filter({ hasText: `${RUN_PREFIX}-Arhiva` });
  await expect(started).toHaveCount(1);
  await expect(
    started.getByRole('link', { name: `Deschideți raportul ${RUN_PREFIX}-Arhiva · 2024`, exact: true }),
  ).toHaveCount(1);
  // No resume card at all — no *Continue* in any of its words, whichever module it would have named.
  await expect(page.getByRole('heading', { name: 'Unde ați rămas' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Continuați/u })).toHaveCount(0);
});

/**
 * **The overview's Suspense boundary, asserted rather than described** (11 Sep 2026).
 *
 * S-05's four regions are sibling Server Components; three read memberships, which is
 * React-`cache()`d and already in flight for the global tier, and one makes the `GET /periods` call
 * nothing else on the screen makes. Only that one is wrapped, so the heading and the membership list
 * flush while the filings stream in. Nothing else could catch the boundary being deleted: every
 * region renders identically once the stream settles, so the whole suite stays green and the screen
 * simply gets slower.
 *
 * **It reads positions, and the first draft read the label alone and was inert.** next-intl ships
 * the message catalogue to the client in the same payload, so *"Se încarcă starea raportărilor"* is
 * in the HTML whether the fallback rendered or not — the boundary-deleted build scored a hit on it
 * at byte 38,390 and the check passed. `role="status"` is the fallback as **markup**, and its
 * position before the filings is the actual claim: the shell was flushed before the overview
 * resolved. Proven both ways — with the boundary the fallback precedes the content, without it the
 * content arrives first and the markup appears nowhere.
 */
test('the overview streams behind its boundary, so the shell does not wait for it', async ({
  page,
}) => {
  // **An editor, since task 190.** S-05 gained a fourth boundary, the second-factor prompt's, with no fallback. For an
  // administrator with no factor it reads the factor's state over the network, so whether it is still pending when the
  // shell flushes is the api's timing — the support-access banner's race again (task 159), and a count that read 2 or
  // 3 by it would say nothing about the overview. For anyone else it resolves from the memberships `GlobalTier` has
  // already awaited, as the heading does, and is inlined; so the count below stays the two regions it names.
  const { organizationId } = await signedIn(page, 'streaming', { role: 'editor' });
  await seedReport({ organizationId, name: `${RUN_PREFIX}-streaming-Brutăria` });

  const response = await page.goto('/home');
  const html = (await response?.text()) ?? '';
  const occurrences = (within: string, needle: string) => within.split(needle).length - 1;

  // **This screen's share of the shell** (task 159). The `(workspace)` layout wraps the route in the
  // response's only `<main>`, and the shell closes it before any streamed segment arrives — so the
  // slice between the two tags is S-05's markup as it was flushed, and nothing the layouts above
  // render can answer a question asked of it.
  expect(occurrences(html, '<main'), 'one main landmark, so it bounds this screen alone').toBe(1);
  const mainAt = html.indexOf('<main');
  const screen = html.slice(mainAt, html.indexOf('</main>'));

  const fallback = screen.indexOf('role="status"');
  const filings = html.indexOf(`${RUN_PREFIX}-streaming-Brutăria`);

  expect(fallback, "the overview's fallback rendered into this screen's shell").toBeGreaterThan(-1);
  expect(filings, 'the filings arrived in the same response').toBeGreaterThan(-1);
  expect(mainAt + fallback, 'the shell flushed before the overview resolved').toBeLessThan(filings);

  /*
    **And the other two boundaries are asserted rather than assumed: the heading's is inert, and the
    memberships list's has streamed since task 128.** `OrganizationHeading` and `MembershipsSection`
    have boundaries and skeletons of their own — UX-90 requires the state to be defined — and both
    read memberships, which is React-`cache()`d and awaited by `GlobalTier` **outside any boundary**
    in the `(app)` layout, so the shell cannot flush before their *data* exists. The heading's content
    is therefore inlined; the list's is not, for the reason the count below gives. (This paragraph
    called both inert until task 159, a correction the comment on the count had already made.)

    **Both assertions below replaced ones that could not fail on their subject** (task 126, found by
    the gate-integrity review, which measured rather than read).

    The first was `indexOf(`${'${RUN_PREFIX}'}-streaming`) < fallback`, called *the heading*. That string's
    first occurrence is at byte **2,260** and the 320 bytes before it are `GlobalTier`'s organization
    **plate** — the band, not this screen's `h1`, which sits at 5,540. So it measured a region in the
    layout and would have stayed green with `OrganizationHeading` streaming. `<hgroup` is this
    region's own markup, it occurs exactly **once** in the response (asserted, so the marker cannot
    silently acquire a second source), and it is here because task 124 corrected the element.

    The second was `memberships < filings`, called *inlined, not streamed*. The memberships read
    resolves before `GET /periods` returns whichever way the region renders, so React flushes it
    first either way: the assertion said "resolves before the periods call", which is
    unconditionally true. What actually distinguishes the two states is **how many boundaries were
    still pending when the shell flushed** — React SSR writes `<!--$?-->` for each one.

    **Counted over the whole response until task 159, which was a different sentence from the one
    the assertion makes.** This comment predicted the failure — *the day the global tier gains a
    boundary of its own it becomes two and this goes red* — and the boundary arrived in task 67.9,
    in the `(app)` layout rather than the tier, with nobody rereading it: UX-124's support-access
    banner, behind `fallback={null}`, whose read resolves before the shell flushes unless the host
    is busy. Two full runs straight after building three apps answered 3; the same journey then
    passed alone each time. So the count is taken inside `<main>`, which no layout's boundary is in.
    **Proven both ways:** a lock held on the banner's table for the request answered 3 over the
    response and 2 here, three runs of three, with the extra marker directly after the band's
    `</header>`; the overview's boundary removed answered 0 in both, and the fallback check above
    went red first.

    **Markers that can only be markup.** A first draft measured the skeletons' own CSS-module class
    names and found them at byte 15,785 — in the **stylesheet**, which carries every class whether or
    not the element rendered. The same shape as the fallback-label check task 115 had to correct —
    and the 2,260 above is the third instance of that family: a marker that is real markup, but not
    the markup the sentence names.
  */
  const hgroup = screen.indexOf('<hgroup');
  // **The rail's deadline card is the one boundary whose streaming is the api's timing** (task 255). It reads the same
  // memoized rows as the overview, so it resolves the moment `GET /periods` does — before the shell flushes on a quick
  // answer (measured: inlined, the overview and the membership list the two pending), after it on a slow one. Its
  // heading is markup only it draws, and the flushed `<main>` holds it exactly when the card was inlined, so the count
  // below adds the card when it streamed instead of letting a race decide the assertion.
  const deadlineInlined = screen.includes('Termenul de depunere');

  // **Two, since task 128 — and the number is the assertion rather than a detail.** It was one:
  // the overview's, with the heading and the membership list inlined because both read memberships
  // and `GlobalTier` awaits that same memoized promise outside any boundary. The *data* is still
  // ready before the shell flushes, and the heading below proves it. What changed is the memberships
  // region's **shape**: task 128 split one async component with one `Promise.all` into a section, a
  // list and N async rows, each awaiting its own translators, so the subtree is still resolving when
  // the shell goes out. Its skeleton renders now, which is UX-90's state finally being used.
  //
  // Task 128 was verified narrowly and its commit said the count was "unchanged by construction
  // rather than by measurement". The construction argument was wrong, and this is the first browser
  // run since — tasks 128, 129 and 130 all waived the suite.
  expect(
    occurrences(screen, '<!--$?-->'),
    "the overview and the memberships list were still pending when the shell flushed — and the deadline card if it was",
  ).toBe(deadlineInlined ? 2 : 3);
  expect(occurrences(html, '<hgroup'), 'S-05 draws exactly one hgroup, so it marks this region alone')
    .toBe(1);
  expect(hgroup, "the heading's own markup was inlined, not streamed").toBeLessThan(fallback);
});

/**
 * Task 190 (UC-193's trigger, NFR-95; `design_spec.md` S-05's amendment of 6 Oct 2026): an Organization Administrator
 * without a second factor is recommended one, *not now* is the account's answer for good, and a member who does not
 * administer is never asked. Turning the factor off brings it back — `totp.e2e-spec.ts` holds that against the store.
 */
test('recommends a second factor to an administrator, and not now is kept across a reload (UC-193, NFR-95)', async ({
  page,
}) => {
  await signedIn(page, 'prompt');
  const prompt = page.getByText('Protejați organizația cu verificarea în doi pași', { exact: true });
  await expect(prompt).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Configurați verificarea în doi pași' })).toHaveAttribute(
    'href',
    '/account/credentials',
  );

  await page.getByRole('button', { name: 'Nu acum', exact: true }).click();
  await expect(prompt).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(prompt).toHaveCount(0);
});

test('does not recommend a second factor to a member who does not administer', async ({ page }) => {
  await signedIn(page, 'prompt-editor', { role: 'editor' });
  // A full document load, not the sign-in's soft navigation: the prompt streams behind its own boundary, so an absence
  // asserted before the stream settled would pass whether or not the role was checked (the gate review's finding).
  await page.goto('/home');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Protejați organizația cu verificarea în doi pași', { exact: true })).toHaveCount(0);
});
