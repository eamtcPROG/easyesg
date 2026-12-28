'use server';

import { ACCOUNT_STATUS, type RegisterAccountRequest, type RegisteredAccountResponse } from '@easyesg/contracts';
import { redirect } from '@/i18n/navigation';
import { API_OUTCOME, mapOutcome } from '@/lib/api-outcome';
import { api } from '@/server/api/api-client';
import { holdRegistrationGrant } from '@/server/sealed/registration-grant';
import { accountStillSignedIn } from '@/server/session/held-account';
import { signInFromRegistration } from '@/server/session/registration-sign-in';
import { getLocale } from 'next-intl/server';
import { toAccountSummary } from '../../shared/tools/account-summary';
import { REGISTRATION_STANDING } from '../../shared/tools/registration-standing';
import type { RegisterResult } from './action-results';

export interface RegisterCommand extends RegisterAccountRequest {
  /** S-03's invitation, when the registration began there — where the reader goes once signed in (task 308). */
  readonly returnTo?: string;
}

/**
 * S-01 register (FR-1, UC-01). The transport rule is stated once, in `shared/actions/actions.ts`.
 *
 * **The grant the account comes with never leaves this tier** (task 308; `architecture.md` §12.5.6's task-308 row). An
 * account that has an address to confirm has it held, sealed, for S-02 to spend. One an invitation has already verified
 * spends it here, and the reader is back at that invitation signed in — unless another tab has signed somebody in since
 * the form was opened, whose session this does not replace (UX-136). Where the exchange answers no session, the account
 * exists all the same and the form sends the reader to sign in.
 */
export async function registerAction({ returnTo, ...input }: RegisterCommand): Promise<RegisterResult> {
  const outcome = await api.post<RegisterAccountRequest, RegisteredAccountResponse>('/auth/register', input);
  if (outcome.status !== API_OUTCOME.Ok) return outcome;

  const { email, status, registrationGrant: grant, registrationGrantExpiresAt: expiresAt } = outcome.value;
  if (status !== ACCOUNT_STATUS.ACTIVE) {
    await holdRegistrationGrant({ grant, email, expiresAt, returnTo });
  } else if ((await accountStillSignedIn()) === null) {
    const standing = await signInFromRegistration({ grant, returnTo });
    if (standing.status === REGISTRATION_STANDING.SIGNED_IN) {
      redirect({ href: standing.href, locale: standing.locale ?? (await getLocale()) });
    }
  }
  return mapOutcome(outcome, toAccountSummary);
}
