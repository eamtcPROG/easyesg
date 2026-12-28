import { isLocale, type Locale } from '@easyesg/i18n';

/**
 * **In `identity/shared/tools/` on one test — read by more than one journey: `register/` and `verify/`, and by the two
 * session seams between them, `server/session/registration-sign-in.ts` and `client/session/registration-watch.ts`.**
 *
 * Where the browser that registered stands (task 308; `architecture.md` §12.5.6's task-308 row): signed in and where to
 * go, waiting for the address to be confirmed, or with nothing to wait for. **These three are the whole of what S-02's
 * waiting page is told** — never why, and never the grant.
 */
export const REGISTRATION_STANDING = {
  /** A session is held for the account that registered, and the reader goes on. */
  SIGNED_IN: 'signed-in',
  /** The address is not confirmed yet: ask again. */
  WAITING: 'waiting',
  /** This browser holds no grant for the address, or one the api no longer honours: stop asking. */
  NONE: 'none',
} as const;

/** The reader goes on, to `href` — in `locale` where the destination or the profile named one. */
export interface SignedInFromRegistration {
  readonly status: typeof REGISTRATION_STANDING.SIGNED_IN;
  readonly href: string;
  readonly locale?: Locale;
}

export type RegistrationStanding =
  | SignedInFromRegistration
  | { readonly status: typeof REGISTRATION_STANDING.WAITING }
  | { readonly status: typeof REGISTRATION_STANDING.NONE };

/**
 * A path on this site: one leading slash and no second, since `//host` is another host's address. The handler answers
 * only paths `postSignInTarget` chose; this holds the browser to the same, because it navigates to what it is told.
 */
const LOCAL_PATH = /^\/(?![/\\])/u;

/** The handler's answer, read back in the browser — validated, never cast; `null` for anything it would not say. */
export function readRegistrationStanding(body: unknown): RegistrationStanding | null {
  if (typeof body !== 'object' || body === null) return null;
  const { status, href, locale } = body as Record<string, unknown>;
  if (status === REGISTRATION_STANDING.WAITING || status === REGISTRATION_STANDING.NONE) return { status };
  if (status !== REGISTRATION_STANDING.SIGNED_IN || typeof href !== 'string' || !LOCAL_PATH.test(href)) return null;
  return { status, href, locale: typeof locale === 'string' && isLocale(locale) ? locale : undefined };
}
