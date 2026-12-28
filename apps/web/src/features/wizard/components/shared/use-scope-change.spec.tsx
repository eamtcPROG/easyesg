import { act, renderHook } from '@testing-library/react';
import { DISCLOSURE_STATE, REPORT_SCOPE } from '@easyesg/contracts';
import { useLayoutEffect, useState, type ComponentType, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStateStore } from '@/client/selection/state-store';
import { useStoreSelector } from '@/client/selection/use-store-selector';
import { API_OUTCOME } from '@/lib/api-outcome';
import { SESSION_STANDING } from '@/lib/session-standing';
import { CONNECTION, FLUSH_FAILURE, initialAutosaveState, type AutosaveState } from '../../tools/autosave-state';
import { useScopeChange } from './use-scope-change';

/** The queue as the step publishes it — the durable one read, nothing unsent. */
const SETTLED: AutosaveState = { ...initialAutosaveState({ online: true }), hydrated: true };
const UNSENT: AutosaveState = {
  ...SETTLED,
  pending: {
    turnover: {
      key: 'turnover',
      write: { elementKey: 'Turnover', valueNumeric: '1000', state: DISCLOSURE_STATE.OK },
      sequence: 1,
    },
  },
};
const LOCKED = { type: 'about:blank', status: 409, title: 'Perioada este blocată' };

const queue = createStateStore(SETTLED);
const { push, retry, changeScope } = vi.hoisted(() => ({ push: vi.fn(), retry: vi.fn(), changeScope: vi.fn() }));

vi.mock('@/i18n/navigation', () => {
  const router = { push };
  return { useRouter: () => router };
});
vi.mock('../../actions/actions', () => ({ changeScopeAction: changeScope }));
vi.mock('../providers/autosave-context', () => ({
  useAutosaveActions: () => ({ retry }),
  useAutosaveNow: () => queue.get,
  useAutosaveSelector: <S,>(select: (state: AutosaveState) => S) => useStoreSelector(queue, select),
}));

/**
 * The provider over a flush that failed, publishing as `AutosaveProvider` does: **after** the commit that moved it, so
 * the render that starts a wait still reads the failure the press has just cleared.
 */
function StandingFailure({ children }: { readonly children: ReactNode }) {
  const [state, setState] = useState<AutosaveState>({ ...UNSENT, failure: { kind: FLUSH_FAILURE.UNREACHABLE } });
  useLayoutEffect(() => {
    queue.publish(state);
    retry.mockImplementation(() => setState(UNSENT));
  }, [state]);
  return children;
}

/**
 * Does one thing and lets what it started settle — the action's answer, and the transition around it. A turn of the
 * clock after the send, since an answer is handed over a turn after it comes (`answerOrUnreachable`).
 */
const settling = async (work: () => void) => {
  await act(async () => {
    work();
    await Promise.resolve();
  });
  await act(() => new Promise<void>((resolve) => setTimeout(resolve)));
};

const drawn = vi.fn();
const adding = (wrapper?: ComponentType<{ readonly children: ReactNode }>) =>
  renderHook(
    () => {
      drawn();
      return useScopeChange({ reportId: 'r1', scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE, landing: '/reports/r1/C1' });
    },
    { wrapper },
  );

/** A change of the report's modules, after what the wizard holds unsent (task 301; UC-192, UX-37). */
describe('useScopeChange', () => {
  beforeEach(() => {
    queue.publish(SETTLED);
    push.mockReset();
    retry.mockReset();
    drawn.mockReset();
    changeScope.mockReset().mockResolvedValue({ status: API_OUTCOME.Ok, value: null, messages: [] });
  });

  it('goes at once where nothing is unsent, and lands where it was asked to', async () => {
    const { result } = adding();
    await settling(() => result.current.change());
    expect(changeScope).toHaveBeenCalledExactlyOnceWith({ reportId: 'r1', scope: REPORT_SCOPE.BASIC_AND_COMPREHENSIVE });
    expect(push).toHaveBeenCalledExactlyOnceWith('/reports/r1/C1');
  });

  it('waits for an answer on its way, asking the queue to try now, and goes once it is acknowledged', async () => {
    queue.publish(UNSENT);
    const { result } = adding();
    await settling(() => result.current.change());
    expect(retry).toHaveBeenCalledOnce();
    expect(changeScope).not.toHaveBeenCalled();
    expect(result.current.busy).toBe(true);

    await settling(() => queue.publish(SETTLED));
    expect(changeScope).toHaveBeenCalledOnce();
    expect(result.current.busy).toBe(false);
  });

  it('waits until the browser’s stored queue is read: before that, nothing pending says nothing', async () => {
    queue.publish({ ...SETTLED, hydrated: false });
    const { result } = adding();
    await settling(() => result.current.change());
    expect(changeScope).not.toHaveBeenCalled();

    // Read, and it held an answer an earlier step left.
    await settling(() => queue.publish(UNSENT));
    expect(changeScope).not.toHaveBeenCalled();
    await settling(() => queue.publish(SETTLED));
    expect(changeScope).toHaveBeenCalledOnce();
  });

  it('is not made where the answers before it are refused, and says why in the api’s words', async () => {
    queue.publish(UNSENT);
    const { result } = adding();
    await settling(() => result.current.change());
    await settling(() => queue.publish({ ...UNSENT, failure: { kind: FLUSH_FAILURE.REFUSED, problem: LOCKED } }));
    expect(changeScope).not.toHaveBeenCalled();
    expect(result.current.failure).toEqual({ status: API_OUTCOME.Problem, problem: LOCKED });
    expect(result.current.busy).toBe(false);

    act(() => result.current.reopen());
    expect(result.current.failure).toBeNull();
  });

  it('is not made offline, whatever is unsent', async () => {
    queue.publish({ ...SETTLED, connection: CONNECTION.OFFLINE });
    const { result } = adding();
    await settling(() => result.current.change());
    expect(changeScope).not.toHaveBeenCalled();
    expect(result.current.failure).toEqual({ status: API_OUTCOME.Unreachable });
  });

  it('is dropped where the session ends under it, saying nothing of its own, and can be asked again', async () => {
    queue.publish(UNSENT);
    const { result } = adding();
    await settling(() => result.current.change());
    await settling(() => queue.publish({ ...UNSENT, session: SESSION_STANDING.ENDED }));
    expect(result.current).toMatchObject({ busy: false, failure: null });

    // Signed in again, the answers go; the change waits to be asked for.
    await settling(() => queue.publish(SETTLED));
    expect(changeScope).not.toHaveBeenCalled();
    await settling(() => result.current.change());
    expect(changeScope).toHaveBeenCalledOnce();
  });

  it('waits out the new attempt a press makes over a failure that stood before it', async () => {
    const { result } = adding(StandingFailure);
    await settling(() => result.current.change());
    expect(result.current.failure).toBeNull();
    expect(result.current.busy).toBe(true);
    await settling(() => queue.publish(SETTLED));
    expect(changeScope).toHaveBeenCalledOnce();
  });

  it('keeps the api’s refusal of the change itself, and goes nowhere', async () => {
    changeScope.mockResolvedValue({ status: API_OUTCOME.Problem, problem: LOCKED });
    const { result } = adding();
    await settling(() => result.current.change());
    expect(result.current.failure).toEqual({ status: API_OUTCOME.Problem, problem: LOCKED });
    expect(push).not.toHaveBeenCalled();
  });

  it('is drawn for nothing the queue does until it is asked (task 276.2)', () => {
    adding();
    drawn.mockClear();
    act(() => queue.publish(UNSENT));
    act(() => queue.publish(SETTLED));
    expect(drawn).not.toHaveBeenCalled();
  });
});
