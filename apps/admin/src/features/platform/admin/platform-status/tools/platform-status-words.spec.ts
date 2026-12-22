import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ro } from '~/test/whole-catalogue';

/**
 * A-24's preview says what S-32 will (task 294), and the two applications each hold their own catalogue — so the words
 * they share are held equal here, read from the web's file rather than imported from it: a preview whose sentence had
 * drifted would show an operator something no reader sees.
 */
const web = JSON.parse(readFileSync(join(process.cwd(), '../web/src/messages/ro.json'), 'utf8')) as Record<string, unknown>;

/** The one catalogue entry that words a status: found by what it holds, so moving it in the web's file changes nothing. */
const statusWords = (value: unknown): Record<string, unknown> | null => {
  if (typeof value !== 'object' || value === null) return null;
  const entry = value as Record<string, unknown>;
  const { status } = entry;
  if (typeof status === 'object' && status !== null && 'maintenance' in status && 'state' in status) {
    return status;
  }
  for (const child of Object.values(entry)) {
    const found = statusWords(child);
    if (found !== null) return found;
  }
  return null;
};

describe('A-24’s preview and S-32', () => {
  it('word the card, the state and the maintenance alike', () => {
    const { preview } = ro.platform.platformStatus;
    const served = statusWords(web);

    expect(served).not.toBeNull();
    expect({ title: preview.card, state: preview.state, maintenance: preview.maintenance }).toEqual({
      title: served?.title,
      state: served?.state,
      maintenance: served?.maintenance,
    });
  });
});
