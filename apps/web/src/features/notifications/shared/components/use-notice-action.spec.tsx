import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import ro from '@/messages/ro.json';
import { useNoticeAction } from './use-notice-action';

/**
 * A mark or a dismissal pressed with no connection (task 311). A query library holds a read back while the browser is
 * offline, so waiting for the notifications to be read again before saying so would say it only once the connection had
 * returned — which is what the client standing here does.
 */
const offline = () => {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries').mockReturnValue(new Promise(() => undefined));
  return { client, invalidate };
};

const mount = (client: QueryClient) =>
  renderHook(() => useNoticeAction(), {
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <NextIntlClientProvider locale="ro" messages={{ notifications: ro.notifications }}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </NextIntlClientProvider>
    ),
  });

describe('useNoticeAction with no connection (task 311)', () => {
  it('says the press did not arrive, and gives the control back', async () => {
    const { client, invalidate } = offline();
    const { result } = mount(client);

    act(() => result.current.run(() => Promise.reject(new TypeError('Failed to fetch'))));

    await waitFor(() => expect(result.current.refusal).not.toBeNull());
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('still has every notification read again after an answer', async () => {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries').mockResolvedValue(undefined);
    const { result } = mount(client);

    act(() => result.current.run(() => Promise.resolve({ status: API_OUTCOME.Ok, value: null, messages: [] })));

    await waitFor(() => expect(invalidate).toHaveBeenCalledOnce());
    expect(result.current.refusal).toBeNull();
  });
});
