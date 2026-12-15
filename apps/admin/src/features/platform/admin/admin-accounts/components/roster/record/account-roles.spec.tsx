import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { expect, it, vi } from 'vitest';
import { ADMIN_PERMISSION, type AdminRosterRow } from '@easyesg/contracts';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { ro } from '~/test/whole-catalogue';
import { ADMIN_ROSTER_QUERY_KEY } from '../../../queries/admin-roster';
import { SYSTEM_AUDIT_LOG_QUERY_KEY } from '../../../queries/system-audit-log';
import { AccountRoles } from './account-roles';

/**
 * What the roles' *save* waits for (task 278.2; `architecture.md` §12.5.6's task-278 row (2)): the roster, whose row the
 * form edits, and not the log the same write adds an entry to. Both reads are **held**, so the order is the case's.
 */
vi.mock('../../../queries/account-actions', () => ({
  changeConsoleRoles: () => Promise.resolve({ status: 'ok', value: undefined, messages: [] }),
}));
vi.mock('~/realm/queries/session', () => ({
  adminSessionQuery: {
    queryKey: ['session'],
    queryFn: () => Promise.resolve({ permissions: [ADMIN_PERMISSION.ACCOUNT_ROLES_ASSIGN] }),
  },
}));

const ROW: AdminRosterRow = {
  id: 'acc-2',
  kind: 'account',
  email: 'operator@easyesg.md',
  role: 'platform_administrator',
  consoleRoles: ['support'],
  standing: 'active',
  lastSignInAt: null,
  expiresAt: null,
  supportAccessRequests: 0,
};

it('frees the save once the roster is read again, with the log still being read', async () => {
  const queryClient = new QueryClient();
  const held = new Map<string, () => void>();
  vi.spyOn(queryClient, 'invalidateQueries').mockImplementation(
    (filters) => new Promise((resolve) => held.set(JSON.stringify(filters?.queryKey), resolve)),
  );
  render(
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>
        <AccountRoles row={ROW} operatorId="acc-1" />
      </QueryClientProvider>
    </IntlProvider>,
  );
  const save = await screen.findByRole('button', { name: ro.platform.accounts.consoleRoles.save });
  await userEvent.click(save);

  await waitFor(() =>
    expect([...held.keys()].toSorted()).toEqual(
      [ADMIN_ROSTER_QUERY_KEY, SYSTEM_AUDIT_LOG_QUERY_KEY].map((key) => JSON.stringify(key)).toSorted(),
    ),
  );
  expect(save).toHaveAttribute('aria-busy', 'true');

  held.get(JSON.stringify(ADMIN_ROSTER_QUERY_KEY))?.();
  await waitFor(() => expect(save).not.toHaveAttribute('aria-busy', 'true'));
});
