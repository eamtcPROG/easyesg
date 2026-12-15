import { API_OUTCOME, CONSOLE_ROLE, type ApiFailure } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ROLE_DRAFT_OUTCOME, standingOutcome, type RoleDraftOutcome } from './role-draft-state';

const FAILURE = { status: API_OUTCOME.Unreachable } as ApiFailure;
const SAVED: RoleDraftOutcome = { kind: ROLE_DRAFT_OUTCOME.SAVED, roles: [CONSOLE_ROLE.SUPPORT, CONSOLE_ROLE.OPERATIONS] };

describe('the role editor’s last outcome (task 67.13)', () => {
  it('stands while the choice is the one it answered, whatever the order', () => {
    expect(standingOutcome({ outcome: SAVED, roles: [CONSOLE_ROLE.OPERATIONS, CONSOLE_ROLE.SUPPORT] })).toBe(SAVED);
  });

  it('leaves a saved notice once the choice changes, so it never stands over a choice it did not save', () => {
    expect(standingOutcome({ outcome: SAVED, roles: [CONSOLE_ROLE.SUPPORT] })).toBeNull();
    expect(standingOutcome({ outcome: SAVED, roles: [CONSOLE_ROLE.SUPPORT, CONSOLE_ROLE.OPERATIONS, CONSOLE_ROLE.CONTENT_AUTHOR] })).toBeNull();
  });

  it('keeps a refusal over the choice it refused, and drops it once the choice changes', () => {
    const refused: RoleDraftOutcome = { kind: ROLE_DRAFT_OUTCOME.REFUSED, roles: [CONSOLE_ROLE.SUPPORT], failure: FAILURE };
    expect(standingOutcome({ outcome: refused, roles: [CONSOLE_ROLE.SUPPORT] })).toBe(refused);
    expect(standingOutcome({ outcome: refused, roles: [] })).toBeNull();
  });

  it('has nothing to show before a save', () => {
    expect(standingOutcome({ outcome: null, roles: [CONSOLE_ROLE.SUPPORT] })).toBeNull();
  });
});
