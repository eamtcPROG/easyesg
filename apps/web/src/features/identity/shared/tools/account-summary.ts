import type { RegisteredAccountResponse } from '@easyesg/contracts';

/**
 * The members of an account the identity screens read, and the projection down from the wire DTO.
 *
 * **In `shared/tools/` on one test: read by more than one journey.** `register/` and `verify/` both
 * answer with an account summary — the same projection of two answers, each of which carries a grant the browser must
 * never see beside it, so what crosses to the client is named here member by member.
 */
export type AccountSummary = Pick<RegisteredAccountResponse, 'id' | 'email' | 'status'>;

export const toAccountSummary = ({ id, email, status }: AccountSummary): AccountSummary => ({
  id,
  email,
  status,
});
