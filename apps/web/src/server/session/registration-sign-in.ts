import 'server-only';
import { PROBLEM_TYPE, type SessionResponse, type SignInFromRegistrationRequest } from '@easyesg/contracts';
import { REGISTRATION_STANDING, type RegistrationStanding } from '@/features/identity/shared/tools/registration-standing';
import { targetLocale } from '@/features/identity/shared/tools/post-sign-in';
import { API_OUTCOME, type ApiFailure } from '@/lib/api-outcome';
import { api } from '../api/api-client';
import { dropRegistrationGrant } from '../sealed/registration-grant';
import { resolvePostSignIn } from './post-sign-in';
import { establishSession } from './session';

/**
 * The browser that registered, signed in without its password (task 308; `architecture.md` §12.5.6's task-308 row) —
 * the one exchange behind S-01's invited registration, S-02's confirmation and S-02's waiting page.
 *
 * **The api decides, and its refusals become standings.** An address not confirmed yet is *waiting*, and nothing was
 * spent; a grant it no longer honours — spent, expired, retired by a changed password or a second factor — is *none*,
 * and the cookie goes with it. Anything else is the failure as it arrived, the grant kept: an api that did not answer
 * has not refused it.
 *
 * **The session ends with the browser**, because nobody was asked whether to stay signed in. The caller has already
 * asked whether another account is signed in here; this never does, and would replace it.
 */
export async function signInFromRegistration(input: {
  readonly grant: string;
  readonly returnTo?: string;
}): Promise<RegistrationStanding | ApiFailure> {
  const outcome = await api.post<SignInFromRegistrationRequest, SessionResponse>('/auth/session/registration', {
    grant: input.grant,
  });

  if (outcome.status !== API_OUTCOME.Ok) {
    if (outcome.status !== API_OUTCOME.Problem) return outcome;
    if (outcome.problem.type === PROBLEM_TYPE.EmailUnverified) return { status: REGISTRATION_STANDING.WAITING };
    if (outcome.problem.type !== PROBLEM_TYPE.RegistrationGrantStale) return outcome;
    await dropRegistrationGrant();
    return { status: REGISTRATION_STANDING.NONE };
  }

  const session = await establishSession({ session: outcome.value, remembered: false });
  const target = await resolvePostSignIn(input.returnTo);
  return {
    status: REGISTRATION_STANDING.SIGNED_IN,
    href: target.href,
    locale: targetLocale(target, session.account.locale),
  };
}
