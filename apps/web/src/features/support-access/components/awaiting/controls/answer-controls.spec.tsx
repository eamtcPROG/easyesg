import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import ro from '@/messages/ro.json';
import { declineSupportAccessAction, grantSupportAccessAction } from '../../../actions/actions';
import { AnswerControls } from './answer-controls';

/**
 * The card's *Decline* and *Grant*, against stubbed actions (task 67.9).
 *
 * The browser suite drives the journey; what is pinned here is what no journey can reach without contriving a
 * race — a refusal shown as the API worded it (another administrator answered first), the catalogue's copy when
 * no answer arrived, and that each button sends its own verb for this request and nothing else.
 *
 * **Mounted under a provider carrying `supportAccess`**, because the controls and their hook read their own words
 * (task 158) — so the buttons are found by the catalogue's wording rather than by strings this spec invented.
 */
vi.mock('../../../actions/actions', () => ({
  grantSupportAccessAction: vi.fn(),
  declineSupportAccessAction: vi.fn(),
  endSupportAccessAction: vi.fn(),
}));

const WORDS = ro.supportAccess;

const renderControls = () =>
  render(
    <NextIntlClientProvider locale="ro" messages={{ supportAccess: ro.supportAccess }}>
      <AnswerControls requestId="request-1" />
    </NextIntlClientProvider>,
  );

describe('the answer controls (task 67.9)', () => {
  beforeEach(() => {
    vi.mocked(grantSupportAccessAction).mockReset();
    vi.mocked(declineSupportAccessAction).mockReset();
  });

  it('sends the grant for this request, and adds nothing of its own once it is accepted', async () => {
    vi.mocked(grantSupportAccessAction).mockResolvedValue({
      status: API_OUTCOME.Ok,
      value: null,
      messages: [],
    });
    renderControls();

    await userEvent.click(screen.getByRole('button', { name: WORDS.awaiting.grant }));

    await waitFor(() => expect(screen.getByRole('button', { name: WORDS.awaiting.grant })).toBeEnabled());
    expect(grantSupportAccessAction).toHaveBeenCalledWith({ requestId: 'request-1' });
    expect(declineSupportAccessAction).not.toHaveBeenCalled();
    expect(screen.queryByText(WORDS.unreachable.title)).toBeNull();
  });

  it('shows a refused answer in the API’s own words', async () => {
    vi.mocked(declineSupportAccessAction).mockResolvedValue({
      status: API_OUTCOME.Problem,
      problem: {
        type: 'https://easyesg.md/problems/conflict',
        status: 409,
        title: 'Cererea nu mai așteaptă un răspuns',
        detail: 'Un alt administrator a răspuns deja. Reîncărcați pagina pentru a vedea situația actuală.',
      },
    });
    renderControls();

    await userEvent.click(screen.getByRole('button', { name: WORDS.awaiting.decline }));

    expect(await screen.findByText('Cererea nu mai așteaptă un răspuns')).toBeInTheDocument();
    expect(
      screen.getByText('Un alt administrator a răspuns deja. Reîncărcați pagina pentru a vedea situația actuală.'),
    ).toBeInTheDocument();
    expect(declineSupportAccessAction).toHaveBeenCalledWith({ requestId: 'request-1' });
  });

  it('says so in its own words when no answer arrived, and clears it when the next send starts', async () => {
    vi.mocked(grantSupportAccessAction)
      .mockResolvedValueOnce({ status: API_OUTCOME.Unreachable })
      .mockReturnValueOnce(new Promise(() => undefined));
    renderControls();

    await userEvent.click(screen.getByRole('button', { name: WORDS.awaiting.grant }));
    expect(await screen.findByText(WORDS.unreachable.title)).toBeInTheDocument();
    expect(screen.getByText(WORDS.unreachable.body)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: WORDS.awaiting.grant }));
    await waitFor(() => expect(screen.queryByText(WORDS.unreachable.title)).toBeNull());
  });

  it('keeps the card and says the same where the browser has no connection (task 311)', async () => {
    vi.mocked(grantSupportAccessAction).mockRejectedValue(new TypeError('Failed to fetch'));
    renderControls();

    await userEvent.click(screen.getByRole('button', { name: WORDS.awaiting.grant }));

    expect(await screen.findByText(WORDS.unreachable.title)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: WORDS.awaiting.grant })).toBeInTheDocument();
  });
});
