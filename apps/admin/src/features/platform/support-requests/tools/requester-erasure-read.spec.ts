import type { RequesterErasurePreview } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ERASURE_STANDING, erasureStandingOf, readRequesterErasure } from './requester-erasure-read';

const PREVIEW: RequesterErasurePreview = {
  reference: 'SR-000042',
  sentSignedIn: true,
  hasAccount: true,
  erases: ['profile'],
  keeps: ['support_requests'],
  heldBackBy: [],
  leavesEmpty: [],
  recorded: false,
};

describe('where an erasure stands (task 197)', () => {
  it('is ready where nothing is in the way', () => {
    expect(erasureStandingOf(PREVIEW)).toBe(ERASURE_STANDING.READY);
    expect(erasureStandingOf({ ...PREVIEW, erases: [], leavesEmpty: ['Lactis SRL'] })).toBe(ERASURE_STANDING.READY);
  });

  it('is held back by an organization, and recorded before anything else', () => {
    expect(erasureStandingOf({ ...PREVIEW, heldBackBy: ['Lactis SRL'] })).toBe(ERASURE_STANDING.HELD_BACK);
    expect(erasureStandingOf({ ...PREVIEW, heldBackBy: ['Lactis SRL'], recorded: true })).toBe(ERASURE_STANDING.RECORDED);
  });
});

describe('the preview’s answer as an arm', () => {
  it('is the preview, or why there is none', () => {
    expect(readRequesterErasure({ status: 'ok', value: PREVIEW, messages: [] })).toEqual({ kind: 'ready', preview: PREVIEW });
    const refused = (status: number) =>
      readRequesterErasure({ status: 'problem', problem: { type: 'https://easyesg.md/problems/any', status } }).kind;
    expect([401, 403, 404].map(refused)).toEqual(['signed_out', 'forbidden', 'unavailable']);
  });
});
