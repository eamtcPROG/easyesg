import { RELATIONSHIP_STATE } from '../models/advisor-relationship.model';
import { stateAsRead } from './state-as-read';

const lastDay = { date: '2026-12-03', timezone: 'Europe/Chisinau' };
// 23:59 on the last day in Chișinău (UTC+2), then the next midnight there.
const onLastDay = new Date('2026-12-03T21:59:00Z');
const dayAfter = new Date('2026-12-03T22:00:00Z');

describe('stateAsRead', () => {
  it('reads an active grant as active through its last day', () => {
    expect(stateAsRead({ relationship: { state: 'active', expiresOn: lastDay }, now: onLastDay })).toBe('active');
  });

  it('reads an active grant past its last day as expired, before the night job records it', () => {
    expect(stateAsRead({ relationship: { state: 'active', expiresOn: lastDay }, now: dayAfter })).toBe('expired');
  });

  it('reads an active grant with no end as active', () => {
    expect(stateAsRead({ relationship: { state: 'active', expiresOn: null }, now: dayAfter })).toBe('active');
  });

  it.each(Object.values(RELATIONSHIP_STATE).filter((state) => state !== RELATIONSHIP_STATE.ACTIVE))(
    'reads a %s relationship as stored, whatever its date',
    (state) => {
      expect(stateAsRead({ relationship: { state, expiresOn: lastDay }, now: dayAfter })).toBe(state);
    },
  );
});
