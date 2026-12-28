import { notFound } from 'next/navigation';
import { UnrecognizedActionError } from 'next/dist/client/components/unrecognized-action-error';
import { describe, expect, it } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import { answerOrUnreachable } from './answer-or-unreachable';

/**
 * What a Server Action's promise can come to in the browser, and which of it is *the platform could not be reached*
 * (task 311). The errors are the ones Next's router and React's Flight client raise, built as they build them.
 */
const thrownBy = (act: () => never): unknown => {
  try {
    return act();
  } catch (error) {
    return error;
  }
};

describe('the answer of a Server Action, or that none arrived (task 311)', () => {
  it('is the action’s own answer where one came', async () => {
    const answer = { status: API_OUTCOME.Ok, value: 'kept', messages: [] } as const;

    await expect(answerOrUnreachable(Promise.resolve(answer))).resolves.toBe(answer);
  });

  it('comes only once the router has finished with it, so an address moved next cannot undo what was saved', async () => {
    const answer = { status: API_OUTCOME.Ok, value: 'kept', messages: [] } as const;
    const given = Promise.resolve(answer);
    let routerFinished = false;
    // Next applies the page an action sent in microtasks that follow the answer; how many is not a contract.
    void given.then(async () => {
      for (let step = 0; step < 50; step += 1) await Promise.resolve();
      routerFinished = true;
    });

    await answerOrUnreachable(given);

    expect(routerFinished).toBe(true);
  });

  it('is unreachable where the browser had no connection', async () => {
    const refused = Promise.reject(new TypeError('Failed to fetch'));

    await expect(answerOrUnreachable(refused)).resolves.toEqual({ status: API_OUTCOME.Unreachable });
  });

  it('is unreachable where something other than the platform replied', async () => {
    const strange = Promise.reject(new Error('An unexpected response was received from the server.'));

    await expect(answerOrUnreachable(strange)).resolves.toEqual({ status: API_OUTCOME.Unreachable });
  });

  it('lets Next’s own signals through, a redirect’s among them, since that is how an action leaves the screen', async () => {
    const leaving = thrownBy(() => notFound());

    await expect(answerOrUnreachable(Promise.reject(leaving as Error))).rejects.toBe(leaving);
  });

  it('lets an action the server failed through, since the platform was reached', async () => {
    const failed = Object.assign(new Error('An error occurred in the Server Components render.'), { digest: '2667547900' });

    await expect(answerOrUnreachable(Promise.reject(failed))).rejects.toBe(failed);
  });

  it('lets an action the server no longer knows through, since only a reload helps', async () => {
    const retired = new UnrecognizedActionError('Server Action "7f" was not found on the server.');

    await expect(answerOrUnreachable(Promise.reject(retired))).rejects.toBe(retired);
  });
});
