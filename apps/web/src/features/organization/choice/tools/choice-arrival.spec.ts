import type { AccountMembership } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { POST_SIGN_IN } from '@/features/identity/shared/tools/post-sign-in';
import { askAgainFrom, choiceReturn, rendersChoice } from './choice-arrival';

describe('whether S-37 answers (task 83.3; task 267)', () => {
  it('answers the branch’s several-and-none-chosen with or without a reason', () => {
    expect(rendersChoice({ href: POST_SIGN_IN.CHOOSE_ORGANIZATION, refused: false })).toBe(true);
    expect(rendersChoice({ href: POST_SIGN_IN.CHOOSE_ORGANIZATION, refused: true })).toBe(true);
  });

  it('answers over a home only with a reason, which is owed even with one organization left', () => {
    expect(rendersChoice({ href: POST_SIGN_IN.HOME, refused: true })).toBe(true);
    expect(rendersChoice({ href: POST_SIGN_IN.HOME, refused: false })).toBe(false);
  });

  it.each([
    POST_SIGN_IN.CREATE_ORGANIZATION,
    POST_SIGN_IN.ORGANIZATION_UNAVAILABLE,
    POST_SIGN_IN.COMPLETE_ACCOUNT,
    POST_SIGN_IN.ACCEPT_TERMS,
    POST_SIGN_IN.SESSION_ENDED,
  ])('leaves %s to the branch, reason or not', (href) => {
    expect(rendersChoice({ href, refused: true })).toBe(false);
  });
});

describe('where the choice goes on to (task 267 row (2))', () => {
  const refusal = { via: 'advisor', standing: 'revoked', clientName: 'Brutăria Lina' } as const;

  it('follows the address S-37 was reached with, its first value where it repeats', () => {
    expect(choiceReturn({ search: { return: '/reports' }, refusal: null })).toBe('/reports');
    expect(choiceReturn({ search: { return: ['/reports', '/home'] }, refusal: null })).toBe('/reports');
    expect(choiceReturn({ search: {}, refusal: null })).toBeUndefined();
  });

  it('carries none after a refusal, whose address was the client’s', () => {
    expect(choiceReturn({ search: { return: '/reports' }, refusal })).toBeUndefined();
  });
});

describe('where S-37 offers to ask the client again (task 267 row (6))', () => {
  const membership = (over: Partial<AccountMembership>): AccountMembership => ({
    id: `m-${over.organizationId ?? 'firm'}`,
    organizationId: 'firm',
    organizationName: 'Contabil SRL',
    organizationType: 'advisor',
    role: 'organization_administrator',
    joinedAt: 1_787_000_000_000,
    firms: [],
    active: false,
    ...over,
  });

  it.each(['revoked', 'expired', 'ended', 'declined'] as const)(
    'offers the one firm the reader administers, on to S-41, where the standing is %s',
    (standing) => {
      expect(askAgainFrom({ memberships: [membership({})], standing })).toEqual({
        organizationId: 'firm',
        returnTo: '/clients/request',
      });
    },
  );

  it.each(['pending', 'outside_staff_scope'] as const)('offers nothing where the standing is %s', (standing) => {
    expect(askAgainFrom({ memberships: [membership({})], standing })).toBeNull();
  });

  it('offers nothing to a firm’s editor, nor beside a company the reader administers', () => {
    expect(askAgainFrom({ memberships: [membership({ role: 'editor' })], standing: 'revoked' })).toBeNull();
    expect(
      askAgainFrom({ memberships: [membership({ organizationType: 'direct_sme' })], standing: 'revoked' }),
    ).toBeNull();
  });

  it('offers nothing where the reader administers two firms, the refusal naming neither', () => {
    const two = [membership({}), membership({ organizationId: 'other-firm' })];
    expect(askAgainFrom({ memberships: two, standing: 'revoked' })).toBeNull();
  });
});
