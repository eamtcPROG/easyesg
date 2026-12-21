import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { sealJson, sealSession, unsealSession, type SessionPayload } from './session-codec';

const SECRET = 'spec-secret-0000000000000000000000000000';

const payload: SessionPayload = {
  accessToken: 'jwt.access.token',
  accessTokenExpiresAt: 1_787_444_100_000,
  refreshToken: 'opaque-refresh-token',
  refreshTokenExpiresAt: 1_788_048_000_000,
  remembered: true,
  account: { id: 'c0ffee00-0000-7000-8000-000000000001', email: 'ana@example.md', displayName: 'Ana Popescu', monogram: 'AP', locale: 'ro', status: 'active', appearance: 'automatic' },
};

describe('the session cookie codec (OQ-33)', () => {
  it('round-trips a payload under the same secret', () => {
    expect(unsealSession({ sealed: sealSession(payload, SECRET), secret: SECRET })).toEqual(payload);
  });

  it('seals non-deterministically — two cookies for one session never match', () => {
    // A fresh GCM nonce per seal; equal cookie values would let an observer correlate.
    expect(sealSession(payload, SECRET)).not.toEqual(sealSession(payload, SECRET));
  });

  it('answers null for a tampered cookie — the auth tag fails before any parser runs', () => {
    const sealed = sealSession(payload, SECRET);
    // Swap the first character for a different valid base64url character — a changed IV byte
    // is enough for GCM's tag to refuse the whole payload.
    const a = 'A'.charCodeAt(0);
    const flipped =
      String.fromCharCode(sealed.charCodeAt(0) === a ? a + 1 : a) + sealed.slice(1);
    expect(unsealSession({ sealed: flipped, secret: SECRET })).toBeNull();
    expect(unsealSession({ sealed: sealed.slice(0, -2), secret: SECRET })).toBeNull();
  });

  it('answers null under a rotated secret — a deploy-time rotation reads as signed out', () => {
    expect(unsealSession({ sealed: sealSession(payload, SECRET), secret: 'a-different-secret' })).toBeNull();
  });

  it('answers null for garbage and for the empty string, without throwing', () => {
    expect(unsealSession({ sealed: 'not-base64url-at-all!!!', secret: SECRET })).toBeNull();
    expect(unsealSession({ sealed: '', secret: SECRET })).toBeNull();
  });

  it('answers null for a validly sealed payload of the wrong shape — validated, never cast', () => {
    // A stale cookie format after a payload change must read as "no session", not crash on a
    // missing member three files later.
    const stale = { accessToken: 'only-this' } as unknown as SessionPayload;
    expect(unsealSession({ sealed: sealSession(stale, SECRET), secret: SECRET })).toBeNull();
  });

  it('answers null for a payload whose locale is outside the registry', () => {
    const foreign = { ...payload, account: { ...payload.account, locale: 'de' } };
    expect(
      unsealSession({ sealed: sealSession(foreign as unknown as SessionPayload, SECRET), secret: SECRET }),
    ).toBeNull();
  });
});


/**
 * `remembered`'s two rules, neither of which any other check observes (task 97's gate review).
 *
 * They pull in opposite directions on purpose and each is one line of code, so each is one
 * mutation away from being silently wrong: the reader tolerates a payload with no such field and
 * calls it *remembered*, while the wire's default for a client that omits it is *false*.
 */
describe('session persistence in the sealed payload (OQ-35)', () => {
  it('opens a payload sealed before the field existed as remembered', () => {
    // Sealed through the generic box rather than `sealSession`, which is the honest simulation:
    // an older build sealed a payload with no such key, and the typed sealer cannot express that
    // shape today — which is the point.
    const { remembered: _dropped, ...legacy } = payload;
    const sealed = sealJson(legacy, SECRET);

    // `true`, not `false`: the session was granted under the original 7 d / 30 d policy, so reading
    // it short would retroactively shorten a window already given — the same view the migration's
    // backfill takes of a session row.
    expect(unsealSession({ sealed: sealed, secret: SECRET })?.remembered).toBe(true);
  });

  it('keeps a declined session declined across the seal', () => {
    const declined = sealSession({ ...payload, remembered: false }, SECRET);
    expect(unsealSession({ sealed: declined, secret: SECRET })?.remembered).toBe(false);
  });
});

/**
 * The identity block's two task-140 members, and the tolerance that keeps a live session alive
 * across the deploy that added them (task 140's gate review).
 *
 * Same shape as `remembered` above and the same reason: a cookie sealed by the previous build
 * carries neither field, and a strict reader would answer `null` for it — which reads as *no
 * session* and signs every signed-in user out for a format change. The difference is that
 * `remembered`'s tolerance has had a test since task 97 and these two shipped with none, so the
 * branch could have been tightened, or typo'd into `undefined`, with every suite green.
 *
 * The fallbacks are **UX-137's own**, not invented for the codec: an account with no name displays
 * its address, and an absent monogram renders the glyph. So a stale cookie shows the pre-140 chrome
 * until its next rotation rather than an error.
 */
describe('the identity block sealed before task 140', () => {
  it('reads a payload with no displayName as the address, and no monogram as null', () => {
    // Sealed through the generic box, like the `remembered` case: the typed sealer cannot express
    // a payload missing a required member, which is exactly what an older build wrote.
    const { displayName: _name, monogram: _mono, ...account } = payload.account;
    const sealed = sealJson({ ...payload, account }, SECRET);

    const opened = unsealSession({ sealed, secret: SECRET });
    expect(opened?.account.displayName).toBe(payload.account.email);
    expect(opened?.account.monogram).toBeNull();
  });

  it('reads a payload sealed before task 288, or one naming no appearance we draw, as following the device', () => {
    const { appearance: _appearance, ...account } = payload.account;
    for (const older of [account, { ...account, appearance: 'sepia' }]) {
      const sealed = sealJson({ ...payload, account: older }, SECRET);
      expect(unsealSession({ sealed, secret: SECRET })?.account.appearance).toBe('automatic');
    }
    const chosen = sealJson({ ...payload, account: { ...account, appearance: 'dark' } }, SECRET);
    expect(unsealSession({ sealed: chosen, secret: SECRET })?.account.appearance).toBe('dark');
  });

  it('still refuses a payload whose identity block is missing something REQUIRED', () => {
    // The tolerance is two members wide and not a general leniency: drop `email` and the reader
    // must answer `null`. Without this the case above would be satisfied by a reader that had
    // stopped validating the block at all.
    const { email: _dropped, ...account } = payload.account;
    const sealed = sealJson({ ...payload, account }, SECRET);

    expect(unsealSession({ sealed, secret: SECRET })).toBeNull();
  });

  it('carries a real name and monogram through the seal unchanged', () => {
    const sealed = sealSession(payload, SECRET);
    const opened = unsealSession({ sealed, secret: SECRET });

    expect(opened?.account.displayName).toBe(payload.account.displayName);
    expect(opened?.account.monogram).toBe(payload.account.monogram);
  });
});

/**
 * The account status sealed since task 155 — what the proxy sends an account in setup to S-36 on.
 * Tolerant like the members above, and for a reason that is a fact rather than a convenience: every
 * session sealed before the field existed was issued to an active account.
 */
describe('the account status in the sealed payload (task 155)', () => {
  it('carries a status through the seal unchanged', () => {
    const sealed = sealSession({ ...payload, account: { ...payload.account, status: 'awaiting_setup' } }, SECRET);

    expect(unsealSession({ sealed, secret: SECRET })?.account.status).toBe('awaiting_setup');
  });

  it('opens a payload sealed before the field existed as active', () => {
    const { status: _dropped, ...account } = payload.account;
    const sealed = sealJson({ ...payload, account }, SECRET);

    expect(unsealSession({ sealed, secret: SECRET })?.account.status).toBe('active');
  });

  it('reads a status outside the vocabulary as active, rather than refusing the session', () => {
    const sealed = sealJson({ ...payload, account: { ...payload.account, status: 'suspended' } }, SECRET);

    expect(unsealSession({ sealed, secret: SECRET })?.account.status).toBe('active');
  });
});
