import { RELATIONSHIP_STATE, type AdvisorRosterEntry, type RelationshipState } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROSTER_VIEW, applyRosterView, askableAgain, readRosterView, rosterViewQuery } from './relationship-roster';

/** A relationship roster's view (tasks 118.1, 245.3): the facet, the search and the page, over an advisor's entries. */
const entry = (over: Partial<AdvisorRosterEntry> = {}): AdvisorRosterEntry => ({
  id: 'rel-1',
  firmOrganizationId: 'firm-1',
  clientOrganizationId: 'client-1',
  clientName: 'Brutăria Lina SRL',
  state: RELATIONSHIP_STATE.ACTIVE,
  entityScope: ['e1'],
  expiresOn: null,
  declineReason: null,
  requestedAt: 1,
  stateChangedAt: 2,
  entities: [{ id: 'e1', name: 'Brutăria Lina SRL' }],
  entityCount: 1,
  plan: null,
  ...over,
});

describe('readRosterView / rosterViewQuery', () => {
  it('reads the bare address as the default view, and writes the default view as the bare address', () => {
    expect(readRosterView({})).toEqual(DEFAULT_ROSTER_VIEW);
    expect(rosterViewQuery(DEFAULT_ROSTER_VIEW)).toBe('');
  });

  it('keeps a state, a search, a page and a page size through the address', () => {
    const view = readRosterView({ state: 'pending', q: ' moara ', page: '2', onpage: '50' });
    expect(view).toEqual({ state: 'pending', q: 'moara', page: 2, pageSize: 50 });
    expect(readRosterView(Object.fromEntries(new URLSearchParams(rosterViewQuery(view))))).toEqual(view);
  });

  it('reads a state that is not one of the six as every state', () => {
    expect(readRosterView({ state: 'archived' }).state).toBe(DEFAULT_ROSTER_VIEW.state);
  });
});

describe('applyRosterView', () => {
  const entries = [
    entry({ id: 'a', clientName: 'Atelierul Liniștit SRL' }),
    entry({ id: 'b', clientName: 'Moara Așteptării SRL', state: RELATIONSHIP_STATE.PENDING }),
    entry({ id: 'c', clientName: 'Brutăria Lina SRL', state: RELATIONSHIP_STATE.DECLINED }),
  ];

  it('keeps the api’s order and filters by state', () => {
    const page = applyRosterView({ entries, view: { ...DEFAULT_ROSTER_VIEW, state: RELATIONSHIP_STATE.PENDING } });
    expect(page.rows.map((row) => row.id)).toEqual(['b']);
    expect(page).toMatchObject({ matched: 1, total: 3 });
  });

  it('searches the client’s name', () => {
    const page = applyRosterView({ entries, view: { ...DEFAULT_ROSTER_VIEW, q: 'moara' } });
    expect(page.rows.map((row) => row.id)).toEqual(['b']);
  });

  it('clamps a page past the last to the last', () => {
    const page = applyRosterView({ entries, view: { ...DEFAULT_ROSTER_VIEW, page: 9 } });
    expect(page.page).toBe(1);
    expect(page.rows).toHaveLength(3);
  });
});

describe('askableAgain (task 293; FR-192, FR-215)', () => {
  const entry = (id: string, state: RelationshipState, client: { org: string | null; name: string }) => ({
    id,
    state,
    clientOrganizationId: client.org,
    clientName: client.name,
  });
  const ids = (entries: Parameters<typeof askableAgain>[0]) => [...askableAgain(entries)];

  it('is a closed entry whose client has neither a waiting nor a granted one', () => {
    expect(
      ids([
        entry('declined', RELATIONSHIP_STATE.DECLINED, { org: 'a', name: 'A' }),
        entry('ended', RELATIONSHIP_STATE.ENDED, { org: 'b', name: 'B' }),
        entry('granted', RELATIONSHIP_STATE.ACTIVE, { org: 'b', name: 'B' }),
      ]),
    ).toEqual(['declined']);
  });

  it('tells two companies of one name apart by their organizations', () => {
    expect(
      ids([
        entry('ended', RELATIONSHIP_STATE.ENDED, { org: 'a', name: 'Moara' }),
        entry('granted', RELATIONSHIP_STATE.ACTIVE, { org: 'b', name: 'Moara' }),
      ]),
    ).toEqual(['ended']);
  });

  it('knows a company not yet registered by its name, folded as the api folds it', () => {
    expect(
      ids([
        entry('withdrawn', RELATIONSHIP_STATE.ENDED, { org: null, name: 'Moara Nouă SRL' }),
        entry('waiting', RELATIONSHIP_STATE.PENDING, { org: null, name: 'moara  noua srl' }),
      ]),
    ).toEqual([]);
    expect(
      ids([
        entry('withdrawn', RELATIONSHIP_STATE.ENDED, { org: null, name: 'Moara Nouă SRL' }),
        entry('since registered', RELATIONSHIP_STATE.ACTIVE, { org: 'a', name: 'Moara Nouă SRL' }),
      ]),
    ).toEqual([]);
  });
});
