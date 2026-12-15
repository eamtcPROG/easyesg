import type { AdvisorEntryPath } from '../models/advisor-entry.model';
import { advisorEditors, type MemberEntryPath } from './advisor-editors';

const NOW = new Date('2026-12-03T10:00:00Z');
const ZONE = 'Europe/Chisinau';

const member = (
  accountId: string,
  over: {
    readonly firm?: string;
    readonly firmRole?: AdvisorEntryPath['firmRole'];
    readonly inStaffScope?: boolean;
    readonly state?: AdvisorEntryPath['relationship']['state'];
    readonly entityScope?: readonly string[];
    readonly expiresOn?: string;
  } = {},
): MemberEntryPath => ({
  accountId,
  path: {
    firmOrganizationId: over.firm ?? 'firm',
    firmRole: over.firmRole ?? 'editor',
    inStaffScope: over.inStaffScope ?? true,
    relationship: {
      state: over.state ?? 'active',
      entityScope: over.entityScope ?? ['e-1'],
      expiresOn: over.expiresOn === undefined ? null : { date: over.expiresOn, timezone: ZONE },
      stateChangedAt: new Date('2026-11-01T00:00:00Z'),
      clientName: 'Brutăria Lina',
    },
  },
});

const editorsOf = (paths: readonly MemberEntryPath[], entityIds: readonly string[] = ['e-1']) =>
  advisorEditors({ paths, entityIds, now: NOW });

describe('advisorEditors (task 121.2; 182/135)', () => {
  it('reaches a staff editor whose scope names the client, and the firm’s administrator with no scope', () => {
    expect(
      editorsOf([member('staff'), member('admin', { firmRole: 'organization_administrator', inStaffScope: false })]),
    ).toEqual(['admin', 'staff']);
  });

  it('reaches no viewer, and no member outside their staff scope', () => {
    expect(editorsOf([member('viewer', { firmRole: 'viewer' }), member('outside', { inStaffScope: false })])).toEqual([]);
  });

  it('reaches nobody through a relationship that is not enterable today', () => {
    expect(
      editorsOf([
        member('pending', { state: 'pending' }),
        member('revoked', { state: 'revoked' }),
        member('ran-out', { expiresOn: '2026-12-02' }),
      ]),
    ).toEqual([]);
    // The last day is included.
    expect(editorsOf([member('last-day', { expiresOn: '2026-12-03' })])).toEqual(['last-day']);
  });

  it('reaches only a member whose grant names one of the entities the notice is about', () => {
    const paths = [member('first', { entityScope: ['e-1'] }), member('second', { entityScope: ['e-2'] }), member('none', { entityScope: [] })];
    expect(editorsOf(paths, ['e-2'])).toEqual(['second']);
    expect(editorsOf(paths, ['e-1', 'e-2'])).toEqual(['first', 'second']);
    expect(editorsOf(paths, [])).toEqual([]);
  });

  it('judges a member of two firms over both paths together, as entry does', () => {
    // A viewer through one firm and an editor through another holds edit access, over the union of the grants.
    expect(
      editorsOf(
        [
          member('both', { firm: 'firm-a', firmRole: 'viewer', entityScope: ['e-1'] }),
          member('both', { firm: 'firm-b', entityScope: ['e-2'] }),
        ],
        ['e-1'],
      ),
    ).toEqual(['both']);
  });
});
