import { Injectable } from '@nestjs/common';
import { requestContext, requestLocale } from '@api/infrastructure/persistence/request-context';
import {
  SubmitSupportRequest,
  type SubmitSupportRequestCommand,
} from '../use-cases/submit-support-request.use-case';
import { isMembershipRole } from '@api/modules/identity/membership/models/membership.model';

/**
 * UC-182 from HTTP (task 77). It resolves the fields the request supplies and the body may not: **who is sending**
 * — the account `AuthGuard` resolved from a bearer, or nobody where none came (`@AdmitsVisitor`) — **for which
 * organization**, the one the session acts for, and since task 236 **in which role** there and **in which language the
 * interface was read**, the negotiated locale (OQ-46). Taken from the body, the first two would let anyone send in
 * another person's or another organization's name.
 */
@Injectable()
export class SupportRequestService {
  constructor(private readonly submitRequest: SubmitSupportRequest) {}

  submit(
    input: Omit<SubmitSupportRequestCommand, 'accountId' | 'organizationId' | 'role' | 'interfaceLocale'>,
  ): Promise<{ readonly reference: string }> {
    const context = requestContext();
    return this.submitRequest.execute({
      ...input,
      accountId: context?.actorId ?? null,
      organizationId: context?.organizationId ?? null,
      // A monitor's officer inside a client holds no role there to record (task 248.1): the request names the client and
      // no role, rather than a role the column's vocabulary does not hold.
      role: isMembershipRole(context?.role) ? context.role : null,
      interfaceLocale: requestLocale(),
    });
  }
}
