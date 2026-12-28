import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { WEB_SESSION_SECRET } from '../../stack';

/** The sealed cookie's name, as `apps/web`'s `REFRESH_COOKIE` spells it. */
export const SESSION_COOKIE = 'easyesg_session';

const GCM_IV_LENGTH = 12;
const GCM_TAG_LENGTH = 16;

/**
 * The same session with its access token past its fifteen minutes (task 281) — what a tab returned to after a break
 * presents, which no journey can wait out. The rest of the session is untouched, so the refresh token is the live one.
 *
 * The seal is `session-codec.ts`'s, written again: that module is `server-only` and refuses to load outside the server
 * bundle. A seal that drifted from it would read as no session, and the journey would end at sign-in.
 */
export function withAgedAccessToken(sealed: string): string {
  const key = createHash('sha256').update(WEB_SESSION_SECRET).digest();
  const raw = Buffer.from(sealed, 'base64url');
  const opened = createDecipheriv('aes-256-gcm', key, raw.subarray(0, GCM_IV_LENGTH));
  opened.setAuthTag(raw.subarray(GCM_IV_LENGTH, GCM_IV_LENGTH + GCM_TAG_LENGTH));
  const payload = JSON.parse(
    Buffer.concat([opened.update(raw.subarray(GCM_IV_LENGTH + GCM_TAG_LENGTH)), opened.final()]).toString('utf8'),
  ) as Record<string, unknown>;

  const iv = randomBytes(GCM_IV_LENGTH);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const aged = JSON.stringify({ ...payload, accessTokenExpiresAt: Date.now() - 1_000 });
  const ciphertext = Buffer.concat([cipher.update(aged, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url');
}

/** What names the browser that registered until its address is confirmed, as `apps/web`'s `REGISTRATION_GRANT_COOKIE`. */
export const REGISTRATION_GRANT_COOKIE = 'easyesg_registration_grant';

/**
 * Confirms an address as any device but the one that registered does (task 308): nobody is signed in, and the screen
 * offers the sign-in.
 *
 * **It is setup for the journeys that go on to sign in themselves** — with a membership granted meanwhile, as another
 * member, on a session they chose to keep. The browser that registered is signed in by its confirmation, which is
 * `registration.spec.ts`'s to prove, and would meet those journeys' sign-in screen already past it. The grant is the
 * whole difference the site can see between the two devices, so dropping it here is the other device. It goes once the
 * link is open: the registration's own page is gone by then, and nothing is left that could write it again.
 */
export async function confirmFromAnotherDevice(page: Page, token: string): Promise<void> {
  await page.goto(`/verify?token=${token}`);
  await page.context().clearCookies({ name: REGISTRATION_GRANT_COOKIE });
  await page.getByRole('button', { name: 'Confirmați adresa' }).click();
  await expect(page.getByText('Adresa este confirmată')).toBeVisible();
}

/**
 * The name every browser journey registers under — `registerAndVerify` and its siblings all fill
 * *Ana* and *Popescu* on S-01, and the social journeys assert `name: 'Ana Popescu'` through the
 * provider stub, which task 139 seeds into `given_name` whole. So UX-137 derives the same display
 * name either way, and one constant serves both.
 */
export const REGISTERED_DISPLAY_NAME = 'Ana Popescu';

/**
 * The account corner's trigger, by its accessible name — **one copy, and it earned that the hard
 * way** (task 140).
 *
 * SC 2.5.3 *Label in Name* is Level A and inside NFR-75's WCAG 2.2 AA: the accessible name must
 * contain the visible label, so when task 140 made the display NAME the visible text the trigger
 * had to be named `<label>: <name>, <address>` rather than by the address alone. That string was
 * written out at **eight** sites across this directory; fixing the one being edited and leaving
 * seven took thirteen browser journeys down in one run, which is the root `CLAUDE.md`'s *"a rule is
 * applied where it holds, not where it was found"* with a bill attached.
 *
 * `label` is a parameter because the chrome is localized and `global-tier.spec.ts` drives the
 * Russian one; `displayName` is one because UX-137 falls the name back to the address for an
 * account that has none, and the accessible name then states the address once rather than twice.
 */
export function accountTrigger(
  page: Page,
  input: {
    readonly email: string;
    readonly displayName?: string | null;
    readonly label?: string;
  },
) {
  const { email, displayName = REGISTERED_DISPLAY_NAME, label = 'Contul dumneavoastră' } = input;
  const name =
    displayName && displayName !== email ? `${label}: ${displayName}, ${email}` : `${label}: ${email}`;
  return page.getByRole('button', { name });
}

/**
 * Leaving the session through the shipped control (task 112).
 *
 * **It became setup rather than an assertion the day the gate gained its second direction.** A
 * screen whose completion issues a session now refuses a caller who already holds one, so a
 * `page.goto('/sign-in')` from a signed-in browser lands on the reader's home and the form is never
 * rendered — which is what took five journeys down when task 112's guard first ran: four in
 * `credentials.spec.ts` and one in `accessibility.spec.ts`, each having reached the sign-in screen
 * by a route no reader takes.
 *
 * So the helper exists to make those journeys faithful rather than to make them pass: a person
 * re-presenting their password leaves first, and this is the control they leave by. §4.2 puts
 * sign-out behind the account corner on every authenticated screen, which is why it is **two**
 * interactions and not one — and why the caller must already be on an `(app)` screen.
 *
 * `session.spec.ts` reads through here too, so the deliverable has one copy: if the menu item moves
 * or is renamed, this times out and every journey that leaves a session says so together.
 */
export async function signOut(page: Page, email: string): Promise<void> {
  await accountTrigger(page, { email }).click();
  await page.getByRole('menuitem', { name: 'Ieșiți din cont' }).click();
  await page.waitForURL('**/sign-in');
}
