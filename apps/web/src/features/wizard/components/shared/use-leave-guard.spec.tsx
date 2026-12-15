import { act, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { DISCLOSURE_STATE } from '@easyesg/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStateStore } from '@/client/selection/state-store';
import { useStoreSelector } from '@/client/selection/use-store-selector';
import ro from '@/messages/ro.json';
import { initialAutosaveState, type AutosaveState } from '../../tools/autosave-state';
import { useLeaveGuard } from './use-leave-guard';

/** The queue as the step publishes it — moved by a case, its readers told as the provider tells them. */
const SENT: AutosaveState = initialAutosaveState({ online: true });
const UNSENT: AutosaveState = {
  ...SENT,
  pending: {
    turnover: {
      key: 'turnover',
      write: { elementKey: 'Turnover', valueNumeric: '1000', state: DISCLOSURE_STATE.OK },
      sequence: 1,
    },
  },
};
const queue = createStateStore(SENT);
const push = vi.fn();

vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('../providers/autosave-context', () => ({
  useAutosaveNow: () => queue.get,
  useAutosaveSelector: <S,>(select: (state: AutosaveState) => S) => useStoreSelector(queue, select),
}));
// A session still held: the guard's own question is what these cases are about.
vi.mock('../providers/use-when-session-held', () => ({ useWhenSessionHeld: () => (then: () => void) => then() }));

/** Called by each render of the guard's caller, so a case can count them. */
const drawn = vi.fn();
function Leaving() {
  const { leave, guard } = useLeaveGuard();
  drawn();
  return (
    <>
      <button type="button" onClick={() => leave('/reports/r1/preview')}>
        Leave
      </button>
      {guard}
    </>
  );
}

const leaving = () =>
  render(
    <NextIntlClientProvider locale="ro" messages={{ organization: ro.organization }}>
      <Leaving />
    </NextIntlClientProvider>,
  );

/** Leaving the step for elsewhere in the app, with UX-37's question where answers are not yet sent (task 43.2). */
describe('useLeaveGuard', () => {
  beforeEach(() => {
    queue.publish(SENT);
  });
  afterEach(() => push.mockReset());

  it('goes at once where nothing is unsent', () => {
    leaving();
    act(() => screen.getByRole('button', { name: 'Leave' }).click());
    expect(push).toHaveBeenCalledWith('/reports/r1/preview');
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('asks first where an answer is not yet sent, and goes nowhere until answered', () => {
    queue.publish(UNSENT);
    leaving();
    act(() => screen.getByRole('button', { name: 'Leave' }).click());
    expect(screen.getByRole('alertdialog', { name: ro.organization.wizard.leave.title })).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it('goes where it was asked to once the queue drains while it asks — nothing is at stake any more', () => {
    queue.publish(UNSENT);
    leaving();
    act(() => screen.getByRole('button', { name: 'Leave' }).click());
    expect(push).not.toHaveBeenCalled();

    // The answer in flight is acknowledged.
    act(() => queue.publish(SENT));
    expect(push).toHaveBeenCalledWith('/reports/r1/preview');
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('is drawn for nothing the queue does until it asks (task 276.2): a finding’s link is one of its callers', () => {
    leaving();
    drawn.mockClear();
    act(() => queue.publish(UNSENT));
    act(() => queue.publish(SENT));
    expect(drawn).not.toHaveBeenCalled();
  });
});
