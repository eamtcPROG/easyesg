import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '@/messages/en.json';
import { API_OUTCOME } from '@/lib/api-outcome';
import { reportUnansweredAction } from '../../actions/actions';
import { NothingAnswered } from './nothing-answered';

/**
 * *Nothing here answered it?* (task 232; `architecture.md` §12.5.6's task-232 row (3)): the field starts from the page's
 * search, what the reader sends goes in the help's language, a sent card thanks them and asks nothing more, and words not
 * recorded say so and keep the field to send again.
 */
vi.mock('../../actions/actions', () => ({ reportUnansweredAction: vi.fn() }));

const report = vi.mocked(reportUnansweredAction);
const copy = en.help.centre.unanswered;

const draw = (words = '') =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <NothingAnswered content="ru" words={words} />
    </NextIntlClientProvider>,
  );

beforeEach(() => vi.clearAllMocks());

describe('NothingAnswered (S-32; task 232)', () => {
  it('starts from the page’s search and sends what the reader wrote, in the help’s language', async () => {
    report.mockResolvedValue({ status: API_OUTCOME.Ok, value: undefined, messages: [] });
    draw('scope 2');
    const field = screen.getByRole('textbox', { name: copy.label });
    expect(field).toHaveValue('scope 2');

    await userEvent.clear(field);
    await userEvent.type(field, 'electricity we do not pay for');
    await userEvent.click(screen.getByRole('button', { name: copy.send }));

    expect(report.mock.calls).toEqual([[{ words: 'electricity we do not pay for', locale: 'ru' }]]);
    expect(await screen.findByText(copy.sent)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('offers nothing to send until the field holds a word', async () => {
    draw();
    const send = screen.getByRole('button', { name: copy.send });
    expect(send).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: copy.label }), '   ');
    expect(send).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: copy.label }), 'x');
    expect(send).toBeEnabled();
  });

  it('says words that were not recorded were not, and keeps the field to send again', async () => {
    report.mockResolvedValue({ status: API_OUTCOME.Unreachable });
    draw('scope 2');
    await userEvent.click(screen.getByRole('button', { name: copy.send }));

    expect(await screen.findByText(copy.failed)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: copy.label })).toHaveValue('scope 2');
  });
});
