import { describe, expect, it } from 'vitest';
import type { OrganizationType } from '@easyesg/contracts';
import { currentSectionKey, workspaceSectionsFor } from './workspace-sections';

/**
 * Which sections a reader's tier draws locked (task 173).
 *
 * **Pinned as an exact list per standing**, for `workspace-navigation.spec.tsx`'s reason: a check that *Users* is
 * locked for an editor passes when *Entities* is locked as well, and an editor opens Entities — its reads are every
 * member's. The literal keys are the wire of this rule; a section added to either side of the line fails here.
 */
const lockedFor = (administers: boolean, organizationType: OrganizationType | null = null) =>
  workspaceSectionsFor({ administers, organizationType, throughMonitor: false })
    .filter((section) => section.locked)
    .map((section) => section.key);

describe('workspaceSectionsFor', () => {
  it('offers a monitor’s officer inside a client the reports alone, whatever the organization’s type (task 248.2)', () => {
    for (const organizationType of [null, 'direct_sme'] as const) {
      expect(
        workspaceSectionsFor({ administers: false, organizationType, throughMonitor: true }).map((section) => [
          section.key,
          section.locked,
        ]),
      ).toEqual([['reports', false]]);
    }
  });

  it('locks the organization and its users for a member who does not administer it', () => {
    expect(lockedFor(false)).toEqual(['organization', 'users']);
  });

  it('locks nothing for an administrator', () => {
    expect(lockedFor(true)).toEqual([]);
  });

  it('keeps every section, in the tier’s order, whatever the standing', () => {
    // Locking marks a section; it never removes one — the owner's choice of locked over absent.
    const order = ['home', 'reports', 'entities', 'organization', 'users'];

    expect(workspaceSectionsFor({ administers: false, organizationType: null, throughMonitor: false }).map((section) => section.key)).toEqual(order);
    expect(workspaceSectionsFor({ administers: true, organizationType: null, throughMonitor: false }).map((section) => section.key)).toEqual(order);
  });

  it('offers an advisory firm its clients, their board, the organization and its people, and nothing of a report', () => {
    // Task 116.5: a firm holds no reports, so Home's overview, Reports and Entities are not drawn (§12.5.6's task-116
    // row (8)); *Clients* is the roster S-40 and *Client board* S-42 (task 118).
    const order = ['clients', 'board', 'organization', 'users'];
    const sections = workspaceSectionsFor({ administers: true, organizationType: 'advisor', throughMonitor: false });

    expect(sections.map((section) => section.key)).toEqual(order);
    expect(sections.map((section) => section.href).slice(0, 2)).toEqual(['/clients', '/clients/board']);
  });

  it('locks every section of a firm for a staff member, the roster and the board being the Administrator’s', () => {
    // 182/144: FR-193 AC-5 and FR-200 AC-8 — a staff member enters a client through the switcher instead.
    expect(lockedFor(false, 'advisor')).toEqual(['clients', 'board', 'organization', 'users']);
    expect(lockedFor(true, 'advisor')).toEqual([]);
  });

  it('offers a monitoring organization its clients, the organization and its people, and nothing of a report', () => {
    // Task 245.3 (§12.5.6's task-245 row (9)): *Clients* is S-44, and S-45 beneath it marks it current.
    const sections = workspaceSectionsFor({ administers: true, organizationType: 'monitor', throughMonitor: false });

    expect(sections.map((section) => section.key)).toEqual([
      'clients',
      'requests',
      'progress',
      'figures',
      'organization',
      'users',
    ]);
    expect(sections[0]?.href).toBe('/monitor/clients');
    expect(currentSectionKey(sections, '/monitor/clients/add')).toBe('clients');
    // Task 247.2 (§12.5.6's task-247 row (4)): S-46 is *Requests*, after *Clients*.
    expect(sections[1]?.href).toBe('/monitor/requests');
    expect(currentSectionKey(sections, '/monitor/requests')).toBe('requests');
    // Task 250 (§12.5.6's task-250 row (1)): S-47 is *Progress* and S-48 *Figures*, after *Requests*.
    expect(sections[2]?.href).toBe('/monitor/progress');
    expect(sections[3]?.href).toBe('/monitor/figures');
    expect(currentSectionKey(sections, '/monitor/figures')).toBe('figures');
  });

  it('leaves an officer the roster, which is theirs too, and locks the organization and its people', () => {
    // Row (12): an officer reads S-44 limited to their clients, so *Clients* is never administration.
    expect(lockedFor(false, 'monitor')).toEqual(['organization', 'users']);
  });

  it('marks the board current on its own address, and the roster on the request form beneath it', () => {
    const sections = workspaceSectionsFor({ administers: true, organizationType: 'advisor', throughMonitor: false });
    expect(currentSectionKey(sections, '/clients/board')).toBe('board');
    expect(currentSectionKey(sections, '/clients/request')).toBe('clients');
    expect(currentSectionKey(sections, '/clients')).toBe('clients');
  });
});

describe('currentSectionKey', () => {
  const sections = workspaceSectionsFor({ administers: true, organizationType: null, throughMonitor: false });

  it('answers the section itself', () => {
    expect(currentSectionKey(sections, '/entities')).toBe('entities');
  });

  it('keeps a section current on the addresses beneath it', () => {
    // 28 Sep 2026: the create form and a record are still *Entities*, and so are an entity's periods.
    expect(currentSectionKey(sections, '/entities/new')).toBe('entities');
    expect(currentSectionKey(sections, '/entities/0190c7a2-7e5d-7000-8000-000000000001/periods')).toBe('entities');
  });

  it('answers the deepest section where one lies beneath another', () => {
    expect(currentSectionKey(sections, '/organization/users')).toBe('users');
    expect(currentSectionKey(sections, '/organization')).toBe('organization');
  });

  it('matches whole segments, and answers nothing outside the tier', () => {
    expect(currentSectionKey(sections, '/entitiesx')).toBeNull();
    expect(currentSectionKey(sections, '/account/credentials')).toBeNull();
  });
});
