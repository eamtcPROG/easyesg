import 'server-only';
import type { SignOutRequest } from '@easyesg/contracts';
import { api } from '../api/api-client';
import { dropRegistrationGrant } from '../sealed/registration-grant';
import { destroySession, readSession } from './session';

/**
 * Sign-out's two halves, whatever asks for them (FR-5, UC-06) — `signOutAction` from the chrome and S-03,
 * and since task 92 the re-authentication dialogue's `DELETE /auth/session`, which is not a Server Action
 * (`architecture.md` §12.5.6's task-92 row says why).
 *
 * **The api call authenticates by the refresh token itself** (task 21: possession is the proof, and it
 * works after the access token expired). **The cookie is cleared whatever the api answered**: the person
 * asked to leave *this* browser, and refusing because of a network blip would strand them signed in; a
 * termination the api never heard leaves a row its idle and absolute lifetimes still bound (OQ-35).
 *
 * A session already gone — the dialogue's ordinary case — skips the call and clears what is left.
 *
 * **What is left includes a registration waiting in this browser** (task 308): somebody leaving a machine leaves nothing
 * on it that signs an account in. It goes here and not in `destroySession`, which S-02's waiting page also reaches, to
 * clear a session the api has ended — on its way to using that very grant.
 */
export async function endHeldSession(): Promise<void> {
  const session = await readSession();
  if (session) {
    await api.delete<SignOutRequest>('/auth/session', { refreshToken: session.refreshToken });
  }
  await destroySession();
  await dropRegistrationGrant();
}
