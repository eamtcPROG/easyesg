import {
  REGISTRATION_STANDING,
  readRegistrationStanding,
  type RegistrationStanding,
  type SignedInFromRegistration,
} from '@/features/identity/shared/tools/registration-standing';
import { nextPollDelay, POLL_INTERVAL } from '../polling/poll-schedule';
import { tabIsVisible } from '../polling/tab-visibility';
import { SESSION_TIER_PATH } from './session-paths';

const JSON_MEDIA_TYPE = 'application/json';

/**
 * How long one question may stay open. **Longer than the web tier can take to answer it**: that is three calls to the
 * api one after another, each given up at ten seconds, and the answer that signs this browser in carries its cookies — a
 * limit inside that time would drop them with the grant already spent.
 */
const ANSWER_LIMIT_MS = 40_000;

/**
 * S-02's waiting page asking the web tier where its registration stands (task 308). `null` is no answer — a refusal, a
 * body this does not know, a request that never arrived or was never answered — and all of them are the same to a page
 * that will ask again.
 *
 * The address travels in the body, never in the request's own address (NFR-30).
 */
export async function askRegistrationStanding(input: {
  readonly email: string;
  readonly fetch?: typeof fetch;
}): Promise<RegistrationStanding | null> {
  const send = input.fetch ?? fetch;
  try {
    const response = await send(SESSION_TIER_PATH.REGISTRATION, {
      method: 'POST',
      headers: { 'content-type': JSON_MEDIA_TYPE, accept: JSON_MEDIA_TYPE },
      body: JSON.stringify({ email: input.email }),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(ANSWER_LIMIT_MS),
    });
    return response.ok ? readRegistrationStanding(await response.json()) : null;
  } catch {
    return null;
  }
}

/**
 * Asks at once, then on OQ-36's schedule, until this browser is signed in or has nothing to wait for (task 308;
 * `architecture.md` §12.5.6's task-308 row). Answers the function that ends it, which an effect returns as its cleanup.
 *
 * **Nothing is asked while the tab is hidden, and it asks at once when the reader comes back** — the ordinary way here:
 * they went to their mailbox in another tab and returned. One question is open at a time, so coming and going while one
 * is on its way adds none, and one nothing answers is given up, or it would be the last.
 *
 * **Not a query**: the identity screens mount no query client, and what this holds is a question asked until it is
 * answered once, not server state a screen reads.
 */
export function watchRegistration(input: {
  readonly email: string;
  readonly onSignedIn: (standing: SignedInFromRegistration) => void;
  readonly ask?: typeof askRegistrationStanding;
}): () => void {
  const ask = input.ask ?? askRegistrationStanding;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let asking = false;
  let ended = false;

  const poll = async (): Promise<void> => {
    if (asking || ended || !tabIsVisible()) return;
    clearTimeout(timer);
    asking = true;
    const standing = await ask({ email: input.email });
    asking = false;
    if (ended) return;

    if (standing?.status === REGISTRATION_STANDING.SIGNED_IN) {
      end();
      input.onSignedIn(standing);
      return;
    }
    if (standing?.status === REGISTRATION_STANDING.NONE) {
      end();
      return;
    }
    failures = standing === null ? failures + 1 : 0;
    timer = setTimeout(
      () => void poll(),
      nextPollDelay({ interval: POLL_INTERVAL.ADDRESS_CONFIRMATION, failures }),
    );
  };

  const onVisibilityChange = () => void poll();

  const end = () => {
    ended = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  void poll();
  return end;
}
