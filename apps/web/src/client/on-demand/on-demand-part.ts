import { createStateStore, type StateStore } from '@/client/selection/state-store';

/** Where a part fetched on demand stands. */
export const PART_STANDING = {
  UNASKED: 'unasked',
  FETCHING: 'fetching',
  HELD: 'held',
  FAILED: 'failed',
} as const;

export type PartState<T> =
  | { readonly standing: typeof PART_STANDING.UNASKED | typeof PART_STANDING.FETCHING }
  | { readonly standing: typeof PART_STANDING.HELD; readonly part: T }
  /** `retrying` while it is fetched again, so what says it failed stays in place until that answers. */
  | { readonly standing: typeof PART_STANDING.FAILED; readonly retrying: boolean };

/** What a server render and hydration see: nothing is fetched on demand before the page is the browser's. */
export const UNASKED = { standing: PART_STANDING.UNASKED } as const;

export interface OnDemandPart<T> extends Pick<StateStore<PartState<T>>, 'get' | 'subscribe'> {
  /** Wanted now: fetches it unless it is held or on its way, and fetches it again where it failed. */
  readonly ask: () => void;
  /**
   * Not wanted yet, fetched in case: a loss is kept quiet, because nobody is waiting, and the part is simply not asked
   * for yet.
   */
  readonly fetchAhead: () => void;
}

/**
 * A part of a screen fetched when the reader opens it (task 276.1; `architecture.md` §12.5.6's task-276 row (1)) — a
 * dynamic `import()` with a place to stand while it is on its way and where it cannot arrive. Declared once per part, at
 * module level beside the component that draws it, so opening it a second time fetches nothing.
 *
 * **Not `next/dynamic`**: that is `React.lazy`, which keeps a rejected import for the page's life — a page left open
 * over a release asks for a file the release removed, a connection drops at the press — and throws it at the nearest
 * error boundary. Here a loss is a state, with a way to try again.
 */
export function onDemandPart<T>(fetchPart: () => Promise<T>): OnDemandPart<T> {
  const store = createStateStore<PartState<T>>(UNASKED);
  const hold = (part: T) => store.publish({ standing: PART_STANDING.HELD, part });

  return {
    get: store.get,
    subscribe: store.subscribe,
    ask: () => {
      const now = store.get();
      if (now.standing === PART_STANDING.HELD || now.standing === PART_STANDING.FETCHING) return;
      if (now.standing === PART_STANDING.FAILED && now.retrying) return;
      store.publish(
        now.standing === PART_STANDING.FAILED
          ? { standing: PART_STANDING.FAILED, retrying: true }
          : { standing: PART_STANDING.FETCHING },
      );
      fetchPart().then(hold, () => store.publish({ standing: PART_STANDING.FAILED, retrying: false }));
    },
    fetchAhead: () => {
      if (store.get().standing !== PART_STANDING.UNASKED) return;
      fetchPart().then(hold, () => undefined);
    },
  };
}
