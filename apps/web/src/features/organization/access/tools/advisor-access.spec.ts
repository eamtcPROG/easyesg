import { RELATIONSHIP_STATE, type ClientAccessEntry } from '@easyesg/contracts';
import { STATUS_MEANING } from '@easyesg/ui';
import { describe, expect, it } from 'vitest';
import { relationshipMeaningOf, chosenEntities, entryFor, grantRequest } from './advisor-access';

const entry = (id: string, state: ClientAccessEntry['state']): ClientAccessEntry =>
  ({ id, state }) as ClientAccessEntry;

const ENTITIES = [
  { id: 'e-1', name: 'Brutăria Lina' },
  { id: 'e-2', name: 'Livada Nordului' },
];

describe('the advisor access region’s decisions (task 119)', () => {
  it('finds the entry a dialogue names only in the state that dialogue acts on', () => {
    const entries = [entry('r-1', RELATIONSHIP_STATE.PENDING), entry('r-2', RELATIONSHIP_STATE.ACTIVE)];
    expect(entryFor({ entries, relationshipId: 'r-1', state: RELATIONSHIP_STATE.PENDING })?.id).toBe('r-1');
    expect(entryFor({ entries, relationshipId: 'r-1', state: RELATIONSHIP_STATE.ACTIVE })).toBeNull();
    expect(entryFor({ entries, relationshipId: 'r-9', state: RELATIONSHIP_STATE.PENDING })).toBeNull();
    expect(entryFor({ entries, relationshipId: null, state: RELATIONSHIP_STATE.ACTIVE })).toBeNull();
  });

  it('says what a choice opens in the organization’s order, and nothing for no choice', () => {
    expect(chosenEntities({ entities: ENTITIES, chosen: { 'e-2': true, 'e-1': true } })).toEqual(ENTITIES);
    expect(chosenEntities({ entities: ENTITIES, chosen: { 'e-1': false } })).toEqual([]);
  });

  it('sends the chosen entities, and a last day with a zone or none', () => {
    expect(grantRequest({ entities: ENTITIES, chosen: { 'e-2': true }, lastDay: '' })).toEqual({
      entityIds: ['e-2'],
      expiresOn: null,
    });
    expect(grantRequest({ entities: ENTITIES, chosen: {}, lastDay: '2027-06-30' }).expiresOn).toEqual({
      date: '2027-06-30',
      timezone: expect.any(String) as string,
    });
  });

  it('reads a request as waiting, a grant as done and a decline as ended', () => {
    expect(relationshipMeaningOf(RELATIONSHIP_STATE.PENDING)).toBe(STATUS_MEANING.WAITING);
    expect(relationshipMeaningOf(RELATIONSHIP_STATE.ACTIVE)).toBe(STATUS_MEANING.DONE);
    expect(relationshipMeaningOf(RELATIONSHIP_STATE.DECLINED)).toBe(STATUS_MEANING.INACTIVE);
  });
});
