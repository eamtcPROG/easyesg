import { describe, expect, it } from 'vitest';
import { INVITATION_STANDING, type InvitationPreview } from '@easyesg/contracts';
import { API_OUTCOME, type ApiOutcome } from '@/lib/api-outcome';
import {
  INVITATION_REMEDY,
  INVITATION_VIEW,
  invitationHandOff,
  invitationRemedy,
  invitationView,
  tellsTheReaderToSignIn,
} from './invitation';

/**
 * S-03's branch (UC-15) — five arms, three of them error states, all decided with no API, no
 * session and no browser. That is the point of the module carrying no `server-only`: the three
 * arms nobody reaches by accident are the ones a browser-only test would never have covered.
 */
describe('invitationView (UC-15, FR-11)', () => {
  const answered = (value: InvitationPreview): ApiOutcome<InvitationPreview> => ({
    status: API_OUTCOME.Ok,
    value,
    messages: [],
  });
  const refused = (type: string, status: number): ApiOutcome<InvitationPreview> => ({
    status: API_OUTCOME.Problem,
    problem: { type: `https://easyesg.md/problems/${type}`, title: 'Refuzat', status, detail: 'De ce.' },
  });

  const usable: InvitationPreview = {
    standing: INVITATION_STANDING.ACCEPTABLE,
    organizationName: 'Alpha SRL',
    invitedEmail: 'ana@example.md',
    role: 'editor',
  };

  it('offers acceptance to the person it names', () => {
    expect(invitationView({ preview: answered(usable), signedInAs: 'ana@example.md' })).toEqual({
      kind: INVITATION_VIEW.ACCEPT,
      invitation: { organizationName: 'Alpha SRL', invitedEmail: 'ana@example.md', role: 'editor' },
    });
  });

  /**
   * The API compares with `emailIdentityKey` and `account_email_key` is a functional index on
   * `lower(email)`. A screen that disagreed would offer a sign-out the acceptance did not need.
   */
  it('matches the address the way the API does', () => {
    expect(
      invitationView({ preview: answered(usable), signedInAs: 'ANA@Example.MD' }).kind,
    ).toBe(INVITATION_VIEW.ACCEPT);
  });

  it('hands a signed-out visitor to S-01', () => {
    expect(invitationView({ preview: answered(usable), signedInAs: null }).kind).toBe(
      INVITATION_VIEW.SIGN_IN_REQUIRED,
    );
  });

  it('names both addresses when the session is somebody else’s', () => {
    expect(invitationView({ preview: answered(usable), signedInAs: 'bob@example.md' })).toEqual({
      kind: INVITATION_VIEW.WRONG_ACCOUNT,
      invitation: { organizationName: 'Alpha SRL', invitedEmail: 'ana@example.md', role: 'editor' },
      signedInAs: 'bob@example.md',
    });
  });

  it.each([
    INVITATION_STANDING.EXPIRED,
    INVITATION_STANDING.CONSUMED,
    INVITATION_STANDING.REVOKED,
    INVITATION_STANDING.UNKNOWN,
  ])('reports %s as unusable, carrying which', (standing) => {
    const preview: InvitationPreview = {
      standing,
      organizationName: null,
      invitedEmail: null,
      role: null,
    };
    expect(invitationView({ preview: answered(preview), signedInAs: null })).toEqual({
      kind: INVITATION_VIEW.UNUSABLE,
      standing,
    });
  });

  /**
   * The ordering, asserted as behaviour: a spent link says so to whoever opens it. Reporting the
   * session mismatch instead would give them a second thing to fix after the first, and only one
   * of the two is true — the API's refusal path takes the same order for the same reason.
   */
  it('reports a spent link before it reports the wrong account', () => {
    const preview: InvitationPreview = {
      standing: INVITATION_STANDING.CONSUMED,
      organizationName: null,
      invitedEmail: null,
      role: null,
    };
    expect(invitationView({ preview: answered(preview), signedInAs: 'bob@example.md' }).kind).toBe(
      INVITATION_VIEW.UNUSABLE,
    );
  });

  /**
   * A preview that answered `acceptable` with details missing cannot happen — but if it ever did,
   * rendering "You have been invited to join null" is the failure mode.
   *
   * **It degrades to `unreachable`, not to `unusable`**, and the distinction is the honest one:
   * nothing is known to be wrong with the invitation, our own tier failed to describe it, so the
   * sentence to show is "we could not load this, your link is probably fine". Reporting it as
   * expired or unknown would state a fact about the reader's invitation that nobody established.
   */
  it('degrades rather than rendering a missing organization name', () => {
    const preview: InvitationPreview = {
      standing: INVITATION_STANDING.ACCEPTABLE,
      organizationName: null,
      invitedEmail: null,
      role: null,
    };
    expect(invitationView({ preview: answered(preview), signedInAs: null }).kind).toBe(INVITATION_VIEW.UNREACHABLE);
  });

  it('distinguishes an unreachable API from an unknown link', () => {
    expect(invitationView({ preview: { status: API_OUTCOME.Unreachable }, signedInAs: null }).kind).toBe(
      INVITATION_VIEW.UNREACHABLE,
    );
  });

  /** A link cut short in the mail: the api refuses the token's shape, and trying again can never help. */
  it('reports a link whose code the API will not read as one it does not know', () => {
    expect(invitationView({ preview: refused('validation-failed', 400), signedInAs: null })).toEqual({
      kind: INVITATION_VIEW.UNUSABLE,
      standing: INVITATION_STANDING.UNKNOWN,
    });
  });

  it('says nothing about the link when the refusal is about something else', () => {
    expect(invitationView({ preview: refused('internal', 500), signedInAs: null }).kind).toBe(
      INVITATION_VIEW.UNREACHABLE,
    );
  });
});

describe('invitationHandOff (UX-38, design_spec S-03)', () => {
  const links = invitationHandOff('tok/en+value');

  it('brings the visitor back to this invitation, not to a generic home', () => {
    expect(links.returnPath).toBe('/invitation/tok%2Fen%2Bvalue');
    expect(links.signIn).toContain(encodeURIComponent(links.returnPath));
  });

  /**
   * The registration route carries the invitation as well as the way back — which is what makes the
   * account it creates already verified (FR-3, §12.5.6's task-26.2 row). Without it the invitee
   * waits for a second email in the one flow that amendment exists to spare them.
   */
  it('carries the invitation on the registration route only', () => {
    expect(links.register).toContain('invitation=tok%2Fen%2Bvalue');
    expect(links.signIn).not.toContain('invitation=');
  });

  /** A token is base64url and needs no escaping — but the shape must survive one that did. */
  it('encodes the token in both positions', () => {
    expect(links.register).not.toContain('tok/en+value');
    expect(links.returnPath).not.toContain('tok/en+value');
  });
});

/**
 * S-03's two remedies (task 114). A signed-in reader was told to sign in; the rule now lives here, so
 * it is a line of spec for both surfaces rather than a browser journey each.
 */
describe('invitationRemedy (task 114, UX-136)', () => {
  const SIGN_IN = '/sign-in?return=%2Finvitation%2Ftok';

  it('sends a reader with no session to sign in, by the address the surface chose', () => {
    expect(invitationRemedy({ destination: null, signIn: SIGN_IN })).toEqual({
      kind: INVITATION_REMEDY.SIGN_IN,
      href: SIGN_IN,
    });
  });

  /**
   * The destination is §4.3's branch, never a fixed `/home` — a member of nothing sent to S-05 lands
   * in an empty workspace, which is the reason UX-136's first clause exists.
   */
  /** Task 160: the branch's answer for a session the api has ended is sign-in, and so is the remedy. */
  it('treats a session the api has ended as no session', () => {
    expect(invitationRemedy({ destination: { href: '/sign-in' }, signIn: SIGN_IN })).toEqual({
      kind: INVITATION_REMEDY.SIGN_IN,
      href: SIGN_IN,
    });
  });

  it.each(['/home', '/create-organization', '/choose-organization'])(
    'sends a signed-in reader where their session belongs (%s), never to sign in',
    (href) => {
      expect(invitationRemedy({ destination: { href }, signIn: SIGN_IN })).toEqual({
        kind: INVITATION_REMEDY.HOME,
        href,
      });
    },
  );
});

describe('tellsTheReaderToSignIn (task 114)', () => {
  it('is the already-used sentence, which says "if you accepted it yourself, sign in"', () => {
    expect(tellsTheReaderToSignIn(INVITATION_STANDING.CONSUMED)).toBe(true);
  });

  it.each([INVITATION_STANDING.EXPIRED, INVITATION_STANDING.REVOKED, INVITATION_STANDING.UNKNOWN])(
    'is not the %s sentence, which never mentions signing in',
    (standing) => {
      expect(tellsTheReaderToSignIn(standing)).toBe(false);
    },
  );
});
