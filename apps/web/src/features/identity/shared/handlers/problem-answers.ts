import 'server-only';
import type { ProblemDocument } from '@easyesg/contracts';
import { NextResponse } from 'next/server';
import { API_OUTCOME, type ApiFailure } from '@/lib/api-outcome';

/**
 * **In `identity/shared/handlers/` on one test — answered by more than one journey's Route Handlers: `reauthenticate/`
 * and, since task 308, `verify/`.**
 *
 * How a session-tier handler says no. **A refusal the api gave is relayed as the api's own problem document at its own
 * status**, wording included (NFR-79). An api that could not be reached is `503` `about:blank`, which is what the
 * pass-through says for the same fact. A request this tier will not act on — a body that is not the shape, a write that
 * failed the same-origin proof — carries its status and nothing else: a sentence minted here would be wording in code
 * (OQ-43), and a forger gets nothing to calibrate against.
 */
const PROBLEM_MEDIA_TYPE = 'application/problem+json';

/** RFC 9457's "the status code is the whole story". */
const ABOUT_BLANK = 'about:blank';

/** Every answer of this tier describes one browser's session at one instant. */
export const NO_STORE = 'no-store';

const UNREACHABLE_STATUS = 503;

export const problem = (document: ProblemDocument): NextResponse =>
  NextResponse.json(document, {
    status: document.status,
    headers: { 'content-type': PROBLEM_MEDIA_TYPE, 'cache-control': NO_STORE },
  });

/** What the api refused with, as it said it — or `503` where it said nothing. */
export const relayed = (failure: ApiFailure): NextResponse =>
  failure.status === API_OUTCOME.Problem
    ? problem(failure.problem)
    : problem({ type: ABOUT_BLANK, status: UNREACHABLE_STATUS });

/** A request this tier will not act on: `400`, a body that is not the shape; `403`, a cross-site write. */
export const refused = (status: 400 | 403): NextResponse => problem({ type: ABOUT_BLANK, status });
