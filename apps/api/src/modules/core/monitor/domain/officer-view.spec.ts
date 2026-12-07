import { RELATIONSHIP_STATE } from '@api/modules/core/advisor/models/advisor-relationship.model';
import type { MonitorRelationship } from '../models/monitor-relationship.model';
import { officerView } from './officer-view';

const at = new Date('2026-12-07T09:00:00.000Z');
const relationship = (id: string, clientOrganizationId: string | null): MonitorRelationship => ({
  id,
  clientOrganizationId,
  clientName: id,
  invitedEmail: clientOrganizationId === null ? `${id}@example.md` : null,
  state: RELATIONSHIP_STATE.PENDING,
  expiresOn: null,
  requestedAt: at,
  stateChangedAt: at,
});

describe('officerView (FR-214; task 245.2)', () => {
  const roster = [relationship('a', 'client-a'), relationship('waiting', null), relationship('b', 'client-b')];

  it('answers every relationship, waiting ones included, to an officer with no limit', () => {
    expect(officerView({ relationships: roster, limit: null }).map((entry) => entry.id)).toEqual(['a', 'waiting', 'b']);
  });

  it('answers only the assigned clients, in roster order, to a limited officer', () => {
    expect(officerView({ relationships: roster, limit: ['client-b', 'client-a'] }).map((entry) => entry.id)).toEqual([
      'a',
      'b',
    ]);
  });

  it('answers nothing to an officer limited to none — an empty limit is not the absence of one', () => {
    expect(officerView({ relationships: roster, limit: [] })).toEqual([]);
  });
});
