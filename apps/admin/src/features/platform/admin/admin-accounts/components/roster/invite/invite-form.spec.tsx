import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { InviteForm } from './invite-form';

/**
 * A-08's invitation form, at the one seam no other gate sees: **the summary's link to the console roles must land on an
 * element**. The roles are a checklist bound through `Controller`, so no bound control derives their id; the form hands
 * the id `FormSummary` derives to the choice, which gives it to the first box. Without that the link reads
 * `#<scope>-consoleRoles` and points at nothing — every assertion about the message still passes.
 */
vi.mock('../../../queries/account-actions', () => ({ inviteAdministrator: vi.fn() }));

/** jsdom implements none of these, and Radix Select calls them while opening (`form-select.spec.tsx`'s stubs). */
beforeAll(() => {
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

const renderForm = () => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </IntlProvider>
  );
  return render(<InviteForm notice={null} onSent={vi.fn()} onCancel={vi.fn()} />, { wrapper });
};

const NONE_CHOSEN = ro.platform.accounts.consoleRoles.noneChosen;

describe('InviteForm (task 67.13)', () => {
  it('links the summary’s missing-roles entry to the first role’s box', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByRole('textbox', { name: /Adresa de e-mail/u }), 'operator@easyesg.md');
    await user.click(screen.getByRole('combobox', { name: 'Domeniul contului' }));
    await user.click(await screen.findByRole('option', { name: /Administrator de platformă/u }));
    await user.click(screen.getByRole('button', { name: 'Trimiteți invitația' }));

    const link = await screen.findByRole('link', { name: NONE_CHOSEN });
    const target = document.getElementById((link.getAttribute('href') ?? '').replace(/^#/u, ''));
    const roles = screen.getByRole('group', { name: ro.platform.accounts.consoleRoles.legend });

    expect(target).not.toBeNull();
    expect(within(roles).getAllByRole('checkbox')[0]).toBe(target);
  });
});
