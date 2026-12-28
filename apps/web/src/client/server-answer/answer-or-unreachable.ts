import { unstable_isUnrecognizedActionError, unstable_rethrow } from 'next/navigation';
import { API_OUTCOME, type ApiFailure } from '@/lib/api-outcome';

type Unreachable = Extract<ApiFailure, { readonly status: typeof API_OUTCOME.Unreachable }>;

/** React's Flight client gives an error the server raised a digest; one raised in the browser has none. */
const wasRaisedByTheServer = (error: unknown): boolean => error instanceof Error && 'digest' in error;

/**
 * Past the microtasks a settled answer leaves behind it, which are the ones Next's router applies the action's page in.
 * A timer and not a count of them: how many there are is Next's own.
 */
const routerToFinish = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

/**
 * What a Server Action answered, or that **the platform could not be reached** (task 311) — around every call a
 * component makes to one: `await answerOrUnreachable(saveAction(…))`.
 *
 * **A press with no connection rejects, and a rejection left to a transition replaces the page**: React hands it to
 * the nearest error boundary, and what the reader typed goes with the form. The answer it becomes here is the one an
 * action already gives when *its* call to the api gets none, so each screen has the words for it and keeps its form.
 *
 * **Three rejections are not that, and go through as they came.** A redirect is how an action leaves the screen. An
 * action the server failed was reached, so *it never arrived* would be untrue and would hide the fault. And an action
 * the server no longer knows — the page is older than the release — is not cured by trying again.
 *
 * **It answers once the router has finished with the action**, because what a caller does next is often to close its
 * dialogue by moving the address (`history.pushState`). Next 16.3.0 loses the page the action sent when that move is still
 * being applied as the action settles: the refresh it owes is started, and the state from before the save is then set over
 * it. The reader was told access was revoked, over a page still showing it granted.
 *
 * **In `client/`** because every feature that calls an action reads it.
 */
export async function answerOrUnreachable<Answer>(answer: Promise<Answer>): Promise<Answer | Unreachable> {
  try {
    const given = await answer;
    await routerToFinish();
    return given;
  } catch (error) {
    unstable_rethrow(error);
    if (unstable_isUnrecognizedActionError(error) || wasRaisedByTheServer(error)) throw error;
    return { status: API_OUTCOME.Unreachable };
  }
}
