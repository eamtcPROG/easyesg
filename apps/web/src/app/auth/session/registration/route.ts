import type { NextRequest } from 'next/server';
import { continueRegistration } from '@/features/identity/verify/handlers/continue-registration';

/**
 * `POST /auth/session/registration` — S-02's waiting page asking whether its address has been confirmed (task 308;
 * UC-03).
 *
 * Outside `[locale]` and the proxy's matcher for `/auth/social/…`'s reason. A shell — the flow is
 * `features/identity/verify/handlers/`.
 */
export function POST(request: NextRequest) {
  return continueRegistration(request);
}
