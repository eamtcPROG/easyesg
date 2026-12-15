import { requestContext } from '@api/infrastructure/persistence/request-context';

/**
 * The organization the request is bound to, which every act on a relationship is judged from (task 116). A route here
 * runs behind `@RequiresRole`, so its absence is a wiring fault, not a caller's error.
 */
export const boundOrganizationId = (): string => {
  const organizationId = requestContext()?.organizationId;
  if (organizationId === undefined) throw new Error('An advisor route reached its service without a bound organization.');
  return organizationId;
};
