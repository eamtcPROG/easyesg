import type { AdvisorEntryPath, NamedEntryPath } from '../models/advisor-entry.model';
import { actingFirms, judgeAdvisorEntry } from './advisor-entry';

const NOW = new Date('2026-12-03T10:00:00Z');
const ZONE = 'Europe/Chisinau';

const path = (over: {
  readonly firmRole?: AdvisorEntryPath['firmRole'];
  readonly inStaffScope?: boolean;
  readonly state?: AdvisorEntryPath['relationship']['state'];
  readonly entityScope?: readonly string[];
  readonly expiresOn?: string | null;
  readonly changed?: string;
  readonly clientName?: string | null;
}): AdvisorEntryPath => ({
  firmOrganizationId: 'firm',
  firmRole: over.firmRole ?? 'editor',
  inStaffScope: over.inStaffScope ?? true,
  relationship: {
    state: over.state ?? 'active',
    entityScope: over.entityScope ?? ['e-1'],
    expiresOn: over.expiresOn ? { date: over.expiresOn, timezone: ZONE } : null,
    stateChangedAt: new Date(over.changed ?? '2026-11-01T00:00:00Z'),
    clientName: over.clientName === undefined ? 'Brutăria Lina' : over.clientName,
  },
});

describe('judgeAdvisorEntry (task 117.1; FR-199, FR-191)', () => {
  it('admits a staff member whose scope names the client, as an editor over the grant', () => {
    expect(judgeAdvisorEntry({ paths: [path({})], now: NOW })).toEqual({
      kind: 'entered',
      role: 'editor',
      entityScope: ['e-1'],
    });
  });

  it('admits the firm’s administrator with no scope, as an editor and never as an administrator (182/144, row (3))', () => {
    const entry = judgeAdvisorEntry({
      paths: [path({ firmRole: 'organization_administrator', inStaffScope: false })],
      now: NOW,
    });
    expect(entry).toEqual({ kind: 'entered', role: 'editor', entityScope: ['e-1'] });
  });

  it('keeps a firm viewer a viewer inside the client (row (3))', () => {
    expect(judgeAdvisorEntry({ paths: [path({ firmRole: 'viewer' })], now: NOW })).toMatchObject({ role: 'viewer' });
  });

  it('enters an empty grant with an empty entity set, which reaches nothing (FR-195 behaviour 5)', () => {
    expect(judgeAdvisorEntry({ paths: [path({ entityScope: [] })], now: NOW })).toEqual({
      kind: 'entered',
      role: 'editor',
      entityScope: [],
    });
  });

  it('refuses a staff member the scope does not name, though the relationship would admit the firm (FR-191 AC-2)', () => {
    expect(judgeAdvisorEntry({ paths: [path({ inStaffScope: false })], now: NOW })).toEqual({
      kind: 'refused',
      standing: 'outside_staff_scope',
      clientName: 'Brutăria Lina',
    });
  });

  it.each(['pending', 'declined', 'revoked', 'expired', 'ended'] as const)(
    'refuses a %s relationship with its own state as the standing (FR-199 AC-2)',
    (state) => {
      expect(judgeAdvisorEntry({ paths: [path({ state })], now: NOW })).toEqual({
        kind: 'refused',
        standing: state,
        clientName: 'Brutăria Lina',
      });
    },
  );

  it('refuses an active relationship past its last day as expired before the night’s job records it (182/142)', () => {
    expect(judgeAdvisorEntry({ paths: [path({ expiresOn: '2026-12-02' })], now: NOW })).toEqual({
      kind: 'refused',
      standing: 'expired',
      clientName: 'Brutăria Lina',
    });
  });

  it('still admits on the last day itself, which is included', () => {
    expect(judgeAdvisorEntry({ paths: [path({ expiresOn: '2026-12-03' })], now: NOW })).toMatchObject({
      kind: 'entered',
    });
  });

  it('unites the usable grants and takes the higher role across two firms (row (5))', () => {
    const entry = judgeAdvisorEntry({
      paths: [
        path({ firmRole: 'viewer', entityScope: ['e-2', 'e-1'] }),
        path({ firmRole: 'editor', entityScope: ['e-3', 'e-1'] }),
        path({ state: 'revoked', entityScope: ['e-9'] }),
      ],
      now: NOW,
    });
    expect(entry).toEqual({ kind: 'entered', role: 'editor', entityScope: ['e-1', 'e-2', 'e-3'] });
  });

  it('names the standing nearest to entry across several refusing paths', () => {
    expect(
      judgeAdvisorEntry({
        paths: [path({ state: 'revoked' }), path({ inStaffScope: false }), path({ expiresOn: '2026-01-01' })],
        now: NOW,
      }),
    ).toMatchObject({ standing: 'outside_staff_scope' });
    expect(
      judgeAdvisorEntry({ paths: [path({ state: 'revoked' }), path({ expiresOn: '2026-01-01' })], now: NOW }),
    ).toMatchObject({ standing: 'expired' });
    expect(
      judgeAdvisorEntry({
        paths: [path({ state: 'declined', changed: '2026-10-01' }), path({ state: 'ended', changed: '2026-11-20' })],
        now: NOW,
      }),
    ).toMatchObject({ standing: 'ended' });
  });

  it('names the client as the latest relationship that copies a name has it, and nothing where none does (task 267)', () => {
    expect(
      judgeAdvisorEntry({
        paths: [
          path({ state: 'revoked', changed: '2026-10-01', clientName: 'Brutăria Lina' }),
          path({ state: 'ended', changed: '2026-11-20', clientName: 'Brutăria Lina SRL' }),
          path({ state: 'declined', changed: '2026-11-25', clientName: null }),
        ],
        now: NOW,
      }),
    ).toEqual({ kind: 'refused', standing: 'declined', clientName: 'Brutăria Lina SRL' });
    expect(judgeAdvisorEntry({ paths: [path({ state: 'revoked', clientName: null })], now: NOW })).toEqual({
      kind: 'refused',
      standing: 'revoked',
      clientName: null,
    });
  });

  it('throws when asked with no path, which no caller should do', () => {
    expect(() => judgeAdvisorEntry({ paths: [], now: NOW })).toThrow();
  });
});

describe('actingFirms (task 271; §12.5.6’s task-271 row (a))', () => {
  const named = (firm: string, name: string, over: Parameters<typeof path>[0] = {}): NamedEntryPath => ({
    ...path(over),
    firmOrganizationId: firm,
    firmName: name,
  });

  it('names every firm whose path admits the person, once each, sorted by name', () => {
    expect(
      actingFirms({
        paths: [named('f-2', 'Zâmbet Audit'), named('f-1', 'Contabil SRL'), named('f-1', 'Contabil SRL')],
        now: NOW,
      }),
    ).toEqual([
      { organizationId: 'f-1', name: 'Contabil SRL' },
      { organizationId: 'f-2', name: 'Zâmbet Audit' },
    ]);
  });

  it('leaves out a firm whose path does not admit the person — closed, past its last day, or outside the scope', () => {
    expect(
      actingFirms({
        paths: [
          named('f-1', 'Contabil SRL', { state: 'revoked' }),
          named('f-2', 'Zâmbet Audit', { expiresOn: '2026-12-02' }),
          named('f-3', 'Bilanț Plus', { inStaffScope: false }),
          named('f-4', 'Audit Nord', { firmRole: 'organization_administrator', inStaffScope: false }),
        ],
        now: NOW,
      }),
    ).toEqual([{ organizationId: 'f-4', name: 'Audit Nord' }]);
  });
});
