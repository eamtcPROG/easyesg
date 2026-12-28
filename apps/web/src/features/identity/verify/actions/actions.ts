'use server';

import {
  ACCOUNT_STATUS,
  type EmailVerifiedResponse,
  type ResendVerificationEmailRequest,
  type VerifyEmailRequest,
} from '@easyesg/contracts';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { API_OUTCOME, mapOutcome } from '@/lib/api-outcome';
import { isSameAddress } from '@/lib/same-address';
import { api } from '@/server/api/api-client';
import { peekRegistrationGrant } from '@/server/sealed/registration-grant';
import { holdSetupGrant } from '@/server/sealed/setup-grant';
import { accountStillSignedIn } from '@/server/session/held-account';
import { signInFromRegistration } from '@/server/session/registration-sign-in';
import { toAccountSummary } from '../../shared/tools/account-summary';
import { heldAccountOtherThan } from '../../shared/tools/held-account';
import { REGISTRATION_STANDING } from '../../shared/tools/registration-standing';
import type { ResendResult, VerifyResult } from './action-results';

/** S-02 verify and resend (FR-3, UC-02). The transport rule is stated once, in `shared/actions/actions.ts`. */
export interface VerifyEmailCommand extends VerifyEmailRequest {
  /** S-03's invitation, when the registration began there — held with a setup grant (task 155). */
  readonly returnTo?: string;
}

export async function verifyEmailAction(command: VerifyEmailCommand): Promise<VerifyResult> {
  const outcome = await api.post<VerifyEmailRequest, EmailVerifiedResponse>('/auth/verify-email', {
    token: command.token,
  });
  // Task 155 (§12.5.6's task-155 row (4)): an account holding no password is confirmed into setup,
  // and the API answers a grant that opens its password step, with the instant it closes. It is held
  // sealed here with the address it belongs to and never returned to the browser — the summary below
  // carries the status, and the screen goes on to the step where the grant is waiting.
  if (
    outcome.status === API_OUTCOME.Ok &&
    outcome.value.setupGrant !== null &&
    outcome.value.setupGrantExpiresAt !== null
  ) {
    await holdSetupGrant({
      grant: outcome.value.setupGrant,
      email: outcome.value.email,
      expiresAt: outcome.value.setupGrantExpiresAt,
      returnTo: command.returnTo,
    });
  }
  if (outcome.status !== API_OUTCOME.Ok) return outcome;

  // Task 160: a reader signed in as another account is offered to switch or to stay, rather than a
  // sign-in the gate would turn away — and, for an account confirmed into setup, rather than the grant's
  // password step, which sits behind the same gate. The held session is asked of the api, so one that
  // has ended elsewhere is cleared here and the ordinary success follows.
  const account = toAccountSummary(outcome.value);
  const signedIn = await accountStillSignedIn();
  const confirmed: VerifyResult = {
    ...outcome,
    value: { ...account, heldAccount: heldAccountOtherThan({ held: signedIn, email: account.email }) },
  };

  // Task 308 (§12.5.6's task-308 row): the browser that registered this address typed its password a moment ago, so the
  // confirmation signs it in and the screen is over. Any other browser — the grant is another's, or there is none — is
  // told the address is confirmed and offered the sign-in, as is this one wherever the exchange answers no session: the
  // address is confirmed either way, and a failure here is never the reader's to read about.
  if (signedIn !== null || account.status !== ACCOUNT_STATUS.ACTIVE) return confirmed;
  const held = await peekRegistrationGrant();
  if (held === null || !isSameAddress(held.email, account.email)) return confirmed;
  const standing = await signInFromRegistration(held);
  if (standing.status === REGISTRATION_STANDING.SIGNED_IN) {
    redirect({ href: standing.href, locale: standing.locale ?? (await getLocale()) });
  }
  return confirmed;
}

export async function resendVerificationAction(
  input: ResendVerificationEmailRequest,
): Promise<ResendResult> {
  const outcome = await api.post<ResendVerificationEmailRequest, undefined>(
    '/auth/verification-email',
    input,
  );
  // 202, uniformly and by design (OQ-55): the answer says nothing about whether the address
  // holds an account, and neither may the screen.
  return mapOutcome(outcome, () => null);
}
