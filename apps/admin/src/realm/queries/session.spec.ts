import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { ADMIN_ROLE } from '@easyesg/contracts';
import type { ConsoleOperator } from '../tools/console-operator';
import { adminSessionQuery, holdSession } from './session';

const operator: ConsoleOperator = {
  id: 'op-2',
  email: 'op@easyesg.md',
  role: ADMIN_ROLE.PLATFORM_ADMINISTRATOR,
  consoleRoles: [],
  permissions: [],
};

describe('holdSession (task 277.1)', () => {
  it('hands the guard the operator who has just signed in', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(adminSessionQuery.queryKey, null);

    holdSession({ queryClient, operator });

    expect(queryClient.getQueryData(adminSessionQuery.queryKey)).toEqual(operator);
  });

  it('drops what was read before them: a refusal would send them back here, and an answer was another operator’s', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['admin', 'roster'], 'refuzat');

    holdSession({ queryClient, operator });

    expect(queryClient.getQueryData(['admin', 'roster'])).toBeUndefined();
  });
});
