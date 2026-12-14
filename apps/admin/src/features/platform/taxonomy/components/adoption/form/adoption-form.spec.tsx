import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { TaxonomyConsole } from '@easyesg/contracts';
import type { ReactNode } from 'react';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { AdoptionForm } from './adoption-form';

/**
 * A-04's adoption form, at the seam between its two choices: **choosing the version judges the template only once the
 * template holds one** (10 Dec 2026). Judged whatever it held, the template told the operator to choose it the moment
 * they chose the version, before they had reached it — and that error, cleared later, moved the button under the
 * pointer (`useBoundField`'s `choice` says how that lost a click in CI).
 */
vi.mock('../../../queries/taxonomy-console', () => ({ TAXONOMY_QUERY_SCOPE: ['taxonomy'], adoptTaxonomyVersion: vi.fn() }));

/** jsdom implements none of these, and Radix Select calls them while opening (`form-select.spec.tsx`'s stubs). */
beforeAll(() => {
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

const CONSOLE: TaxonomyConsole = {
  versions: [
    { version: '2026-02-01', templateVersions: ['1.0.0'] },
    { version: '2026-05-01', templateVersions: ['1.1.0'] },
  ],
  candidates: [],
  adoption: [],
  mappings: [],
};

const TEMPLATE_MISSING = ro.platform.taxonomy.adoption.templateMissing;

const renderForm = () => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </IntlProvider>
  );
  return render(<AdoptionForm console={CONSOLE} />, { wrapper });
};

const choose = async (user: ReturnType<typeof userEvent.setup>, field: string, option: string) => {
  const combobox = screen.getByRole('combobox', { name: field });
  await user.click(combobox);
  await user.click(await screen.findByRole('option', { name: option }));
  await waitFor(() => expect(combobox).toHaveTextContent(option));
  // The re-judgement is a promise the change starts; let it settle before reading what it said.
  await act(async () => {});
};

describe('AdoptionForm', () => {
  it('says nothing of a template not yet chosen when the version is chosen', async () => {
    const user = userEvent.setup();
    renderForm();

    await choose(user, ro.platform.taxonomy.adoption.version, '2026-05-01');

    expect(screen.queryByText(TEMPLATE_MISSING)).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: ro.platform.taxonomy.adoption.template })).not.toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('refuses a chosen template the newly chosen version does not offer', async () => {
    const user = userEvent.setup();
    renderForm();

    await choose(user, ro.platform.taxonomy.adoption.version, '2026-02-01');
    await choose(user, ro.platform.taxonomy.adoption.template, '1.0.0');
    expect(screen.queryByText(TEMPLATE_MISSING)).not.toBeInTheDocument();

    await choose(user, ro.platform.taxonomy.adoption.version, '2026-05-01');

    expect(await screen.findByText(TEMPLATE_MISSING)).toBeInTheDocument();
  });
});
