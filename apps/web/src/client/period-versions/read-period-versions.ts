import { readResultObject, type PeriodVersions } from '@easyesg/contracts';

/** On this application's own origin, which holds the session: the browser never calls the api's (AD-12). */
const VERSIONS_PASS_THROUGH = '/api/v1/periods/versions';

/**
 * The template and taxonomy versions a period starting on a day would be pinned to (task 312; FR-66), or `null` where
 * they cannot be said — refused, unreachable, or answered in a shape that is not the api's. One `null` for all of them,
 * because the screen says one thing: they could not be read, and the report can be created all the same.
 */
export async function readPeriodVersions(input: {
  /** ISO `YYYY-MM-DD`. */
  readonly startsOn: string;
  readonly fetch?: typeof fetch;
}): Promise<PeriodVersions | null> {
  const send = input.fetch ?? fetch;
  const query = new URLSearchParams({ startsOn: input.startsOn });
  try {
    const response = await send(`${VERSIONS_PASS_THROUGH}?${query.toString()}`, {
      headers: { accept: 'application/json' },
      credentials: 'same-origin',
    });
    if (!response.ok) return null;
    return readResultObject<PeriodVersions>(await response.json(), VERSIONS_PASS_THROUGH).object;
  } catch {
    return null;
  }
}
