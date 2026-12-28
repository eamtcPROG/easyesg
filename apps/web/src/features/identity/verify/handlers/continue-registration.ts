import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { API_OUTCOME } from '@/lib/api-outcome';
import { isSameAddress } from '@/lib/same-address';
import { peekRegistrationGrant } from '@/server/sealed/registration-grant';
import { accountStillSignedIn } from '@/server/session/held-account';
import { signInFromRegistration } from '@/server/session/registration-sign-in';
import { isCrossSiteWrite } from '@/server/session/same-origin';
import { NO_STORE, refused, relayed } from '../../shared/handlers/problem-answers';
import { REGISTRATION_STANDING, type RegistrationStanding } from '../../shared/tools/registration-standing';
import { readWaitingAddress } from '../tools/waiting-address';

const told = (standing: RegistrationStanding): NextResponse =>
  NextResponse.json(standing, { headers: { 'cache-control': NO_STORE } });

/**
 * `POST /auth/session/registration` — S-02's waiting page asking whether its address has been confirmed, and signing
 * this browser in once it has (task 308; `architecture.md` §12.5.6's task-308 row).
 *
 * **A Route Handler, because it is asked every few seconds and writes cookies when it succeeds**: a Server Action that
 * sets one re-renders the page it was called from (the task-92 row measured it).
 *
 * **Whose session this browser holds is asked first.** The registered account's own is the confirmation having gone
 * through in another tab, so the page goes on as it. Another account's is left alone and the page stops waiting —
 * replacing it would move that reader's other tabs to an account they did not choose.
 */
export async function continueRegistration(request: NextRequest): Promise<NextResponse> {
  if (isCrossSiteWrite(request)) return refused(403);
  const email = readWaitingAddress(await request.json().catch(() => null));
  if (email === null) return refused(400);

  const signedIn = await accountStillSignedIn();
  if (signedIn !== null) {
    return told(
      isSameAddress(signedIn.email, email)
        ? { status: REGISTRATION_STANDING.SIGNED_IN, href: signedIn.home }
        : { status: REGISTRATION_STANDING.NONE },
    );
  }

  const held = await peekRegistrationGrant();
  if (held === null || !isSameAddress(held.email, email)) return told({ status: REGISTRATION_STANDING.NONE });

  const answer = await signInFromRegistration(held);
  return answer.status === API_OUTCOME.Problem || answer.status === API_OUTCOME.Unreachable
    ? relayed(answer)
    : told(answer);
}
