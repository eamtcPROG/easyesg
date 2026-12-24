import { DISCLOSURE_STATE } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { siteField } from '@/test/site-fixture';
import { AUTOSAVE_EVENT, autosaveReducer, initialAutosaveState, writeKey } from './autosave-state';
import { heldAnswerIn } from './held-answer';
import { writeFor } from './values';

/** What a field holds now, whoever last said it (task 292). */
describe('heldAnswerIn', () => {
  const town = siteField({ elementKey: 'CityOfSite', valueText: 'Orhei', state: DISCLOSURE_STATE.OK });

  it('is the served answer until the reader gives another, which it is at once', () => {
    const quiet = initialAutosaveState({ online: true });
    expect(heldAnswerIn(quiet, town)).toBe(town);

    const changed = autosaveReducer(quiet, { type: AUTOSAVE_EVENT.CHANGED, write: writeFor(town, 'Bălți') });
    expect(heldAnswerIn(changed, town).valueText).toBe('Bălți');
  });

  it('is the acknowledged answer once nothing of it is on its way', () => {
    const stored = {
      ...initialAutosaveState({ online: true }),
      committed: { [writeKey(town)]: { ...town, id: '1', valueText: 'Bălți', updatedAt: 1 } as never },
    };
    expect(heldAnswerIn(stored, town).valueText).toBe('Bălți');
  });
});
