import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { OneButtonForm } from './one-button-form';

/** One button that sends one thing (task 311): what it says when nothing came back, and that the next press is a new one. */
const words = ro.identity.unreachable;

const draw = (action: () => Promise<void>) =>
  render(
    <NextIntlClientProvider locale="ro" messages={{ identity: ro.identity }}>
      <OneButtonForm action={action}>Send</OneButtonForm>
    </NextIntlClientProvider>,
  );

describe('OneButtonForm', () => {
  it('sends its action once for a press, and says nothing where it was answered', async () => {
    const action = vi.fn(() => Promise.resolve());
    draw(action);
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(action).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('stays, and says what happened and what to do, where the browser has no connection', async () => {
    draw(() => Promise.reject(new TypeError('Failed to fetch')));
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    const said = await screen.findByRole('alert');
    expect(said).toHaveTextContent(words.body);
    expect(said).toHaveTextContent(words.action);
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });

  it('takes the message away when it is pressed again', async () => {
    const action = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockReturnValueOnce(new Promise(() => undefined));
    draw(action);
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(action).toHaveBeenCalledTimes(2);
  });
});
