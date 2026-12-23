import { describe, expect, it } from 'vitest';
import { NO_ACT, SET_ACT, SET_ACT_EVENT, SET_NOTICE, setActsReducer, type AskedAct, type SetActEvent, type SetNotice } from './set-acts';

const REVERTING: AskedAct = { act: SET_ACT.REVERT, revision: 4 };
const DONE: SetNotice = { kind: SET_NOTICE.DONE, act: SET_ACT.REVERT, revision: 3 };
const after = (...events: SetActEvent[]) => events.reduce(setActsReducer, NO_ACT);

describe('an act on a set', () => {
  it('is asked about, stays asked while it is sent, and is answered by one notice', () => {
    const sent = after({ type: SET_ACT_EVENT.ASKED, asked: REVERTING }, { type: SET_ACT_EVENT.SENT });
    expect(sent.asked).toBe(REVERTING);
    expect(setActsReducer(sent, { type: SET_ACT_EVENT.ANSWERED, notice: DONE })).toEqual({ ...NO_ACT, notice: DONE });
    expect(setActsReducer(sent, { type: SET_ACT_EVENT.WITHDRAWN })).toEqual(NO_ACT);
  });

  it('points out what is missing until an act goes through, in place of the last notice', () => {
    const held = after(
      { type: SET_ACT_EVENT.ANSWERED, notice: DONE },
      { type: SET_ACT_EVENT.HELD_BACK, act: SET_ACT.PUBLISH, rows: [] },
    );
    expect(held).toEqual({ ...NO_ACT, heldBack: SET_ACT.PUBLISH });
    expect(setActsReducer(held, { type: SET_ACT_EVENT.DISMISSED }).heldBack).toBe(SET_ACT.PUBLISH);
    expect(setActsReducer(held, { type: SET_ACT_EVENT.SENT })).toEqual(NO_ACT);
  });

  it('held back, opens the rows that lack something and stops hiding any', () => {
    const held = after(
      { type: SET_ACT_EVENT.ROW_TOGGLED, id: 'coal' },
      { type: SET_ACT_EVENT.SEARCHED, word: 'gaz' },
      { type: SET_ACT_EVENT.GROUP_TURNED, key: 'B3', open: false },
      { type: SET_ACT_EVENT.HELD_BACK, act: SET_ACT.PUBLISH, rows: ['peat'] },
    );
    expect([...held.opened]).toEqual(['coal', 'peat']);
    expect(held.word).toBe('');
    expect(held.folds.size).toBe(0);
    expect([...setActsReducer(held, { type: SET_ACT_EVENT.ROW_TOGGLED, id: 'coal' }).opened]).toEqual(['peat']);
  });

  it('leaves the table as it stands once answered, and shows a row that joins it', () => {
    const searched = after({ type: SET_ACT_EVENT.SEARCHED, word: 'gaz' }, { type: SET_ACT_EVENT.ANSWERED, notice: DONE });
    expect(searched.word).toBe('gaz');
    const joined = setActsReducer(searched, { type: SET_ACT_EVENT.ROW_JOINED, id: 'new' });
    expect(joined.word).toBe('');
    expect([...joined.opened]).toEqual(['new']);
  });
});
