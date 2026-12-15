import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DRAFT_STANDING,
  clearSupportDraft,
  draftReadBack,
  draftStandingOf,
  readSupportDraft,
  serverDraftStanding,
  subscribeDraftStanding,
  supportDraftSlot,
  writeSupportDraft,
} from './support-draft-store';

/**
 * A `Storage` held in memory. **Stubbed so the test owns the store**: Node 26 defines a global `localStorage` that
 * answers `undefined` without `--localstorage-file`, and shadows jsdom's (`dismissed-notes.spec.ts` meets the same).
 */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, value);
    },
  };
}

/** A store the browser refuses — site data blocked, or the quota spent: every access throws. */
function refusedStorage(): Storage {
  const refuse = () => {
    throw new DOMException('refused', 'SecurityError');
  };
  return { length: 0, clear: refuse, getItem: refuse, key: refuse, removeItem: refuse, setItem: refuse };
}

describe('the support draft store (S-34; task 236)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps a slot per account and one for every visitor, its version in the key', () => {
    expect(supportDraftSlot('account-1')).toBe('easyesg.support-draft.v1.account-1');
    expect(supportDraftSlot('account-2')).not.toBe(supportDraftSlot('account-1'));
    expect(supportDraftSlot(null)).toBe('easyesg.support-draft.v1.visitor');
  });

  it('reads back what was written, nothing from another reader’s slot, and nothing once cleared', () => {
    const slot = supportDraftSlot('account-1');
    expect(writeSupportDraft({ slot, draft: { question: 'De ce?' } })).toBe(true);
    expect(readSupportDraft(slot)).toEqual({ question: 'De ce?' });
    expect(readSupportDraft(supportDraftSlot('account-2'))).toBeNull();
    clearSupportDraft(slot);
    expect(readSupportDraft(slot)).toBeNull();
  });

  it('reads no draft from a value that is not JSON', () => {
    localStorage.setItem(supportDraftSlot(null), '{not json');
    expect(readSupportDraft(supportDraftSlot(null))).toBeNull();
  });

  it('says a refused write kept nothing, reads a refused store as no draft, and clears without throwing', () => {
    vi.stubGlobal('localStorage', refusedStorage());
    const slot = supportDraftSlot(null);
    expect(writeSupportDraft({ slot, draft: {} })).toBe(false);
    expect(readSupportDraft(slot)).toBeNull();
    expect(() => clearSupportDraft(slot)).not.toThrow();
  });

  it('stands reading until read back, then restored or keeping — and the server never reads anything else', () => {
    expect(draftStandingOf(supportDraftSlot('standing-1'))).toBe(DRAFT_STANDING.READING);
    expect(serverDraftStanding()).toBe(DRAFT_STANDING.READING);
    draftReadBack({ slot: supportDraftSlot('standing-1'), restored: true });
    draftReadBack({ slot: supportDraftSlot('standing-2'), restored: false });
    expect(draftStandingOf(supportDraftSlot('standing-1'))).toBe(DRAFT_STANDING.RESTORED);
    expect(draftStandingOf(supportDraftSlot('standing-2'))).toBe(DRAFT_STANDING.KEEPING);
  });

  it('says saved only when asked to, says refused whether asked or not, and tells its listeners once per change', () => {
    const slot = supportDraftSlot('standing-3');
    draftReadBack({ slot, restored: false });
    const heard = vi.fn();
    const unsubscribe = subscribeDraftStanding(heard);
    writeSupportDraft({ slot, draft: {} });
    expect(draftStandingOf(slot)).toBe(DRAFT_STANDING.KEEPING);
    expect(heard).not.toHaveBeenCalled();
    writeSupportDraft({ slot, draft: {}, saying: true });
    writeSupportDraft({ slot, draft: {}, saying: true });
    expect(draftStandingOf(slot)).toBe(DRAFT_STANDING.SAVED);
    expect(heard).toHaveBeenCalledTimes(1);
    vi.stubGlobal('localStorage', refusedStorage());
    writeSupportDraft({ slot, draft: {} });
    expect(draftStandingOf(slot)).toBe(DRAFT_STANDING.REFUSED);
    unsubscribe();
    draftReadBack({ slot, restored: true });
    expect(heard).toHaveBeenCalledTimes(2);
  });
});
