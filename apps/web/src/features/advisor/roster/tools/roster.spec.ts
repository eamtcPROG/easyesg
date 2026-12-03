import { RELATIONSHIP_STATE, type AdvisorRosterEntry } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROSTER_VIEW,
  ROSTER_ENDING,
  applyRosterView,
  readRosterView,
  rosterRowActions,
  rosterViewQuery,
} from './roster';

/** S-40's read model (task 118.1): the facet, the search, the page and what each state offers. */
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

describe('rosterRowActions (S-40; FR-194 beh. 4)', () => {
  it('lets an active entry be entered or ended', () => {
    expect(rosterRowActions(RELATIONSHIP_STATE.ACTIVE)).toEqual({ enter: true, ending: ROSTER_ENDING.END });
  });

  it('lets a pending request be withdrawn, and not entered', () => {
    expect(rosterRowActions(RELATIONSHIP_STATE.PENDING)).toEqual({ enter: false, ending: ROSTER_ENDING.WITHDRAW });
  });

  it.each([RELATIONSHIP_STATE.REVOKED, RELATIONSHIP_STATE.EXPIRED, RELATIONSHIP_STATE.DECLINED, RELATIONSHIP_STATE.ENDED])(
    'offers nothing on a %s record',
    (state) => {
      expect(rosterRowActions(state)).toEqual({ enter: false, ending: null });
    },
  );
});
