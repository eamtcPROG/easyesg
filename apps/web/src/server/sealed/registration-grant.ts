import 'server-only';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';
import { REGISTRATION_GRANT_COOKIE } from '@/lib/session-cookie';
import { sealJson, unsealJson } from '../session/session-codec';

/**
 * The registration grant, held between S-01's form and the confirmation of the address (task 308; `architecture.md`
 * §12.5.6's task-308 row): what lets the browser that registered be signed in once its address is confirmed.
 *
 * **`setup-grant.ts`'s shape, with two differences.** The cookie carries no `Max-Age`, so it goes when the browser
 * closes: a registration left on a shared machine must not sign in whoever opens it next. The grant's own end is the
 * api's instant, checked at every read. And **reading spends nothing** — S-02's waiting page reads it every few seconds,
 * and the api alone decides whether it is spent, so what ends it here is `dropRegistrationGrant`.
 */
export interface HeldRegistrationGrant {
  readonly grant: string;
  /** The address registered: only that account is signed in by it, whichever address a link opened here confirms. */
  readonly email: string;
  /** Epoch-ms, as the API answered it. */
  readonly expiresAt: number;
  /** UX-38's deep link — S-03's invitation, when the registration began there. */
  readonly returnTo?: string;
}

export async function holdRegistrationGrant(held: HeldRegistrationGrant): Promise<void> {
  (await cookies()).set(REGISTRATION_GRANT_COOKIE, sealJson(held, env.sessionSecret), {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
  });
}

/** Validated, never cast — a stale or foreign shape reads as "no grant", which is the ordinary sign-in. */
function readHeld(parsed: unknown): HeldRegistrationGrant | null {
  if (typeof parsed !== 'object' || parsed === null) return null;
  const { grant, email, expiresAt, returnTo } = parsed as Record<string, unknown>;
  if (typeof grant !== 'string' || typeof email !== 'string' || typeof expiresAt !== 'number') {
    return null;
  }
  if (expiresAt <= Date.now()) return null;
  return { grant, email, expiresAt, returnTo: typeof returnTo === 'string' ? returnTo : undefined };
}

export async function peekRegistrationGrant(): Promise<HeldRegistrationGrant | null> {
  const sealed = (await cookies()).get(REGISTRATION_GRANT_COOKIE)?.value;
  return sealed ? readHeld(unsealJson({ sealed, secret: env.sessionSecret })) : null;
}

/** Spent, refused as stale, or overtaken — a session begun in this browser, or a sign-out from it. */
export async function dropRegistrationGrant(): Promise<void> {
  (await cookies()).delete(REGISTRATION_GRANT_COOKIE);
}
