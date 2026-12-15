import { Injectable } from '@nestjs/common';
import { requestContext } from '@api/infrastructure/persistence/request-context';
import { AuthenticationRequiredError } from '@api/modules/identity/membership/errors/membership.errors';
import type { AccountSupportRequests } from '../models/support-request-status.model';
import { ListAccountSupportRequests } from '../use-cases/list-account-support-requests.use-case';

/**
 * A member's *Your earlier requests* (task 239; §12.5.6's task-239 row (4)) — the account is the session's, never the
 * wire's, so nobody lists another person's requests.
 */
@Injectable()
export class AccountSupportRequestsService {
  constructor(private readonly listRequests: ListAccountSupportRequests) {}

  list(): Promise<AccountSupportRequests> {
    return this.listRequests.execute({ accountId: sessionAccount() });
  }
}

/** `AuthGuard` closes the surface, so no actor here is a wiring defect, refused as `SavedHelpArticles` does. */
const sessionAccount = (): string => {
  const actorId = requestContext()?.actorId;
  if (actorId === undefined) throw new AuthenticationRequiredError();
  return actorId;
};
