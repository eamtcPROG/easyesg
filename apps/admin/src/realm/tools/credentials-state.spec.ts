import { describe, expect, it } from 'vitest';
import type { ApiFailure } from '@easyesg/contracts';
import {
  CREDENTIALS_EVENT,
  CREDENTIALS_NOTICE,
  CREDENTIALS_SECTION,
  CREDENTIALS_STAGE,
  cardMayOpen,
  credentialsReducer,
  initialCredentialsState,
  noticeSection,
  stageSection,
  type CredentialsStage,
  type CredentialsState,
} from './credentials-state';

/**
 * A-19's transitions (tasks 151, 294). Kinds and sections are asserted as literals on purpose — the root file's test
 * exception: they are what a renamed value must break.
 */
const refusal: ApiFailure = {
  status: 'problem',
  problem: { type: 'https://easyesg.md/problems/credential-invalid', status: 403, title: 'x', detail: 'y' },
};
const offer = { secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/easyesg:ana?secret=JBSWY3DPEHPK3PXP' };
const rest = initialCredentialsState(undefined);
const at = (stage: CredentialsStage, over: Partial<CredentialsState> = {}): CredentialsState => ({
  ...rest,
  stage,
  ...over,
});
const beginning = at({ kind: CREDENTIALS_STAGE.BEGINNING_ENROLMENT });
const enrolling = at({ kind: CREDENTIALS_STAGE.ENROLLING, offer, password: 'Parola123!' });
const showing = at({ kind: CREDENTIALS_STAGE.SHOWING_CODES, codes: ['AAAA-BBBB-CCCC-DDDD'] });
const recovered = initialCredentialsState('recovered');

describe('credentialsReducer (A-19, UC-212)', () => {
  it('is born at rest, with the arrival notice when A-01’s recovery sent the operator here', () => {
    expect(rest).toEqual({ stage: { kind: 'idle' }, pending: false, notice: null, returnTo: null });
    expect(recovered.notice).toEqual({ kind: 'recovered' });
  });

  it('opens one card at a time, leaving an enrolment under way and the secret with it', () => {
    expect(
      credentialsReducer(enrolling, { type: CREDENTIALS_EVENT.OPENED, stage: CREDENTIALS_STAGE.ISSUING_CODES }),
    ).toEqual({ stage: { kind: 'issuing_codes' }, pending: false, notice: null, returnTo: null });
  });

  it('opens nothing while a write runs or codes are on screen', () => {
    const open = { type: CREDENTIALS_EVENT.OPENED, stage: CREDENTIALS_STAGE.CHANGING_PASSWORD } as const;
    const running = { ...beginning, pending: true };
    expect(credentialsReducer(running, open)).toBe(running);
    expect(credentialsReducer(showing, open)).toBe(showing);
    expect([cardMayOpen(running), cardMayOpen(showing), cardMayOpen(enrolling), cardMayOpen(rest)]).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });

  it('closes a card on a cancel, handing focus back to it, and never while its write runs', () => {
    expect(credentialsReducer(enrolling, { type: CREDENTIALS_EVENT.DISMISSED })).toEqual({
      stage: { kind: 'idle' },
      pending: false,
      notice: null,
      returnTo: 'factor',
    });
    expect(credentialsReducer(showing, { type: CREDENTIALS_EVENT.DISMISSED }).returnTo).toBe('recovery-codes');
    const running = { ...enrolling, pending: true };
    expect(credentialsReducer(running, { type: CREDENTIALS_EVENT.DISMISSED })).toBe(running);
  });

  it('keeps the arrival notice while cards open and close, and retires any notice when a write starts', () => {
    const opened = credentialsReducer(recovered, {
      type: CREDENTIALS_EVENT.OPENED,
      stage: CREDENTIALS_STAGE.BEGINNING_ENROLMENT,
    });
    expect(opened.notice).toEqual({ kind: 'recovered' });
    expect(credentialsReducer(opened, { type: CREDENTIALS_EVENT.DISMISSED }).notice).toEqual({ kind: 'recovered' });
    expect(credentialsReducer(opened, { type: CREDENTIALS_EVENT.ACTION_STARTED })).toEqual({
      stage: { kind: 'beginning_enrolment' },
      pending: true,
      notice: null,
      returnTo: null,
    });

    // Another card's outcome goes with the card it described.
    const changed = at({ kind: CREDENTIALS_STAGE.IDLE }, {
      notice: { kind: CREDENTIALS_NOTICE.PASSWORD_CHANGED, otherSessionsTerminated: 0 },
    });
    expect(
      credentialsReducer(changed, { type: CREDENTIALS_EVENT.OPENED, stage: CREDENTIALS_STAGE.ISSUING_CODES }).notice,
    ).toBeNull();
  });

  it('places a refusal in the open card and leaves it open, its secret still there to retype against', () => {
    const acting = credentialsReducer(enrolling, { type: CREDENTIALS_EVENT.ACTION_STARTED });
    expect(credentialsReducer(acting, { type: CREDENTIALS_EVENT.ACTION_REFUSED, failure: refusal })).toEqual({
      ...enrolling,
      notice: { kind: 'refused', section: 'factor', failure: refusal },
    });
    expect(credentialsReducer(rest, { type: CREDENTIALS_EVENT.ACTION_REFUSED, failure: refusal })).toBe(rest);
  });

  it('closes on a changed password, saying how many other sessions ended', () => {
    expect(
      credentialsReducer(at({ kind: CREDENTIALS_STAGE.CHANGING_PASSWORD }, { pending: true }), {
        type: CREDENTIALS_EVENT.PASSWORD_CHANGED,
        otherSessionsTerminated: 2,
      }),
    ).toEqual({
      stage: { kind: 'idle' },
      pending: false,
      notice: { kind: 'password_changed', otherSessionsTerminated: 2 },
      returnTo: 'password',
    });
  });

  it('holds the password that opened an enrolment until it ends, and nowhere after', () => {
    const offered = credentialsReducer(
      { ...beginning, pending: true },
      { type: CREDENTIALS_EVENT.ENROLMENT_OFFERED, offer, password: 'Parola123!' },
    );
    expect(offered).toEqual({
      stage: { kind: 'enrolling', offer, password: 'Parola123!' },
      pending: false,
      notice: null,
      returnTo: null,
    });
    const replaced = credentialsReducer({ ...offered, pending: true }, { type: CREDENTIALS_EVENT.FACTOR_REPLACED });
    expect(replaced).toEqual({
      stage: { kind: 'idle' },
      pending: false,
      notice: { kind: 'factor_replaced' },
      returnTo: 'factor',
    });
  });

  it('shows a set just issued in the card that asked for it', () => {
    expect(
      credentialsReducer(at({ kind: CREDENTIALS_STAGE.ISSUING_CODES }, { pending: true }), {
        type: CREDENTIALS_EVENT.CODES_ISSUED,
        codes: ['AAAA-BBBB-CCCC-DDDD'],
      }),
    ).toEqual(showing);
  });
});

describe('where a stage and a notice stand', () => {
  it('names the card each stage opens, and none at rest', () => {
    expect(
      [rest, at({ kind: CREDENTIALS_STAGE.CHANGING_PASSWORD }), beginning, enrolling, showing].map(({ stage }) =>
        stageSection(stage),
      ),
    ).toEqual([null, 'password', 'factor', 'factor', 'recovery-codes']);
    expect(stageSection({ kind: CREDENTIALS_STAGE.ISSUING_CODES })).toBe('recovery-codes');
  });

  it('draws the arrival notice above the cards and every other notice in its own', () => {
    expect(noticeSection({ kind: CREDENTIALS_NOTICE.RECOVERED })).toBeNull();
    expect(noticeSection({ kind: CREDENTIALS_NOTICE.PASSWORD_CHANGED, otherSessionsTerminated: 0 })).toBe('password');
    expect(noticeSection({ kind: CREDENTIALS_NOTICE.FACTOR_REPLACED })).toBe('factor');
    expect(
      noticeSection({
        kind: CREDENTIALS_NOTICE.REFUSED,
        section: CREDENTIALS_SECTION.RECOVERY_CODES,
        failure: refusal,
      }),
    ).toBe('recovery-codes');
  });
});
