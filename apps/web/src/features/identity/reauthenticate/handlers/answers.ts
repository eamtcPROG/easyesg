import 'server-only';
import { PROBLEM_TYPE } from '@easyesg/contracts';
import { NextResponse } from 'next/server';
import { SESSION_ENDED_STATUS } from '@/lib/session-standing';
import { NO_STORE, problem } from '../../shared/handlers/problem-answers';
import { REAUTHENTICATION, type ReauthenticationAnswerStatus } from '../tools/reauthentication-answer';

/**
 * How the dialogue's handlers answer (task 92) — written in one place, so the browser's two readings of them
 * (`readReauthenticationAnswer`, `probeSession`) have one writer to agree with.
 *
 * **Failures as HTTP, answers as a body.** The failures are every session-tier handler's alike and live in
 * `identity/shared/handlers/problem-answers.ts` since task 308; what is here is what the dialogue alone is told.
 */
const HELD_STATUS = 204;

/** A `200` naming what happened. */
export const answered = (status: Exclude<ReauthenticationAnswerStatus, typeof REAUTHENTICATION.RECOVERED>): NextResponse =>
  NextResponse.json({ status }, { headers: { 'cache-control': NO_STORE } });

/** A resumption a recovery code earned, with the codes left beside it (task 190) — the one answer carrying a value. */
export const recovered = (remaining: number | null): NextResponse =>
  NextResponse.json({ status: REAUTHENTICATION.RECOVERED, remaining }, { headers: { 'cache-control': NO_STORE } });

/** The probe's *ended* — the type and status the pass-through refuses a session-less write with. */
export const sessionEnded = (): NextResponse =>
  problem({ type: PROBLEM_TYPE.AuthenticationRequired, status: SESSION_ENDED_STATUS });

/** The probe's *held*. */
export const sessionHeld = (): NextResponse =>
  new NextResponse(null, { status: HELD_STATUS, headers: { 'cache-control': NO_STORE } });

/** A sign-out done: nothing to say, and the browser navigates on. */
export const signedOut = (): NextResponse =>
  new NextResponse(null, { status: HELD_STATUS, headers: { 'cache-control': NO_STORE } });
