'use server';

import type { AccountAppearance, ChooseAppearanceRequest } from '@easyesg/contracts';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import { api } from '@/server/api/api-client';
import { readSession, renewSession } from '@/server/session/session';

/**
 * The account menu's *Appearance*, written to the account (task 288; FR-9). The transport rule is stated once, in
 * `identity/shared/actions/actions.ts`.
 *
 * **The session is renewed after it**, as S-27's save does and for its reason: the frame draws the appearance from the
 * session, and a refresh is how the session learns what the account now says. The cookie that writes makes the reader's
 * own page render again, so the choice they were shown ahead becomes the account's without a second request.
 */
export async function chooseAppearanceAction(
  input: ChooseAppearanceRequest,
): Promise<ApiOutcome<AccountAppearance>> {
  const outcome = await api.put<ChooseAppearanceRequest, AccountAppearance>('/account/appearance', input);
  if (outcome.status !== API_OUTCOME.Ok) return outcome;

  const current = await readSession();
  if (current !== null) await renewSession(current);
  return outcome;
}
