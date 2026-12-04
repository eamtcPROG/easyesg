import { FakeReportingEntityStore, anEntity } from '@api/modules/core/entity/testing/entity.fakes';
import { FakeOrganizationStore, anOrganization } from '@api/modules/core/organization/testing/organization.fakes';
import { InsufficientRoleError } from '@api/modules/identity/membership/errors/membership.errors';
import {
  ExpiryBeforeTodayError,
  GrantInvalidError,
  RelationshipNotFoundError,
  RelationshipStateConflictError,
} from '../errors/advisor.errors';
import { RELATIONSHIP_STATE } from '../models/advisor-relationship.model';
import {
  CLIENT_ID,
  FIRM_ID,
  FakeAdvisorRelationshipStore,
  FakeRelationshipAnnouncements,
  aRelationship,
} from '../testing/advisor.fakes';
import { ChangeAdvisorGrant } from './change-advisor-grant.use-case';
import { DeclineAdvisorRequest } from './decline-advisor-request.use-case';
import { EndEngagement } from './end-engagement.use-case';
import { GrantAdvisorAccess } from './grant-advisor-access.use-case';
import { RevokeAdvisorAccess } from './revoke-advisor-access.use-case';

const RELATIONSHIP_ID = aRelationship().id;
const ENTITY_ID = anEntity().id;
const SECOND_ENTITY_ID = '00000000-0000-0000-0000-0000000000a2';
const NOW = new Date('2026-12-03T10:00:00.000Z');
const CHISINAU = 'Europe/Chisinau';

const grantWith = (
  store: FakeAdvisorRelationshipStore,
  clientName = 'Brutăria Lina SRL',
  announcements = new FakeRelationshipAnnouncements(),
) =>
  new GrantAdvisorAccess(
    store,
    announcements,
    new FakeReportingEntityStore([anEntity()]),
    new FakeOrganizationStore(anOrganization({ id: CLIENT_ID, name: clientName })),
    () => NOW,
  );

const changeWith = (
  store: FakeAdvisorRelationshipStore,
  clientName = 'Brutăria Lina SRL',
  announcements = new FakeRelationshipAnnouncements(),
) =>
  new ChangeAdvisorGrant(
    store,
    announcements,
    new FakeReportingEntityStore([anEntity(), anEntity({ id: SECOND_ENTITY_ID })]),
    new FakeOrganizationStore(anOrganization({ id: CLIENT_ID, name: clientName })),
    () => NOW,
  );

describe('the acts on an advisor relationship (task 116.3, 116.8, 119.4)', () => {
  describe('grant', () => {
    it('activates a pending request over the chosen entities and day, copying the client’s name', async () => {
      const store = new FakeAdvisorRelationshipStore();
      const granted = await grantWith(store).execute({
        relationshipId: RELATIONSHIP_ID,
        entityIds: [ENTITY_ID, ENTITY_ID],
        expiresOn: { date: '2026-12-31', timezone: CHISINAU },
        organizationId: CLIENT_ID,
      });
      expect(granted).toMatchObject({
        state: 'active',
        entityScope: [ENTITY_ID],
        expiresOn: { date: '2026-12-31', timezone: CHISINAU },
        clientName: 'Brutăria Lina SRL',
      });
    });

    it('grants nothing where nothing is chosen', async () => {
      const granted = await grantWith(new FakeAdvisorRelationshipStore()).execute({
        relationshipId: RELATIONSHIP_ID,
        entityIds: [],
        expiresOn: null,
        organizationId: CLIENT_ID,
      });
      expect(granted.entityScope).toEqual([]);
      expect(granted.expiresOn).toBeNull();
    });

    it('admits today as the last day and refuses yesterday, in the date’s own zone', async () => {
      const today = grantWith(new FakeAdvisorRelationshipStore()).execute({
        relationshipId: RELATIONSHIP_ID,
        entityIds: [],
        expiresOn: { date: '2026-12-03', timezone: CHISINAU },
        organizationId: CLIENT_ID,
      });
      await expect(today).resolves.toMatchObject({ state: 'active' });

      const store = new FakeAdvisorRelationshipStore();
      await expect(
        grantWith(store).execute({
          relationshipId: RELATIONSHIP_ID,
          entityIds: [],
          expiresOn: { date: '2026-12-02', timezone: CHISINAU },
          organizationId: CLIENT_ID,
        }),
      ).rejects.toBeInstanceOf(ExpiryBeforeTodayError);
      expect(store.rows[0].state).toBe('pending');
    });

    it('refuses an entity the client does not hold, and a day that does not exist', async () => {
      await expect(
        grantWith(new FakeAdvisorRelationshipStore()).execute({
          relationshipId: RELATIONSHIP_ID,
          entityIds: ['00000000-0000-0000-0000-0000000000ff'],
          expiresOn: null,
          organizationId: CLIENT_ID,
        }),
      ).rejects.toBeInstanceOf(GrantInvalidError);
      await expect(
        grantWith(new FakeAdvisorRelationshipStore()).execute({
          relationshipId: RELATIONSHIP_ID,
          entityIds: [],
          expiresOn: { date: '2027-02-30', timezone: CHISINAU },
          organizationId: CLIENT_ID,
        }),
      ).rejects.toBeInstanceOf(GrantInvalidError);
    });

    it('refuses the firm granting its own request, as the wrong actor', async () => {
      await expect(
        grantWith(new FakeAdvisorRelationshipStore()).execute({
          relationshipId: RELATIONSHIP_ID,
          entityIds: [],
          expiresOn: null,
          organizationId: FIRM_ID,
        }),
      ).rejects.toBeInstanceOf(InsufficientRoleError);
    });
  });

  describe('change', () => {
    const granted = () =>
      new FakeAdvisorRelationshipStore([
        aRelationship({
          state: RELATIONSHIP_STATE.ACTIVE,
          entityScope: [ENTITY_ID],
          expiresOn: { date: '2026-12-31', timezone: CHISINAU },
          clientName: 'Brutăria Lina',
        }),
      ]);

    it('replaces an active grant’s entities and last day, keeping it active and copying the name again', async () => {
      const store = granted();
      const changed = await changeWith(store).execute({
        relationshipId: RELATIONSHIP_ID,
        entityIds: [SECOND_ENTITY_ID],
        expiresOn: null,
        organizationId: CLIENT_ID,
      });
      expect(changed).toMatchObject({
        state: 'active',
        entityScope: [SECOND_ENTITY_ID],
        expiresOn: null,
        clientName: 'Brutăria Lina SRL',
      });
    });

    it('narrows a grant to nothing where nothing is chosen', async () => {
      const changed = await changeWith(granted()).execute({
        relationshipId: RELATIONSHIP_ID,
        entityIds: [],
        expiresOn: null,
        organizationId: CLIENT_ID,
      });
      expect(changed.entityScope).toEqual([]);
    });

    it('refuses a request still pending, which is granted rather than changed', async () => {
      await expect(
        changeWith(new FakeAdvisorRelationshipStore()).execute({
          relationshipId: RELATIONSHIP_ID,
          entityIds: [],
          expiresOn: null,
          organizationId: CLIENT_ID,
        }),
      ).rejects.toBeInstanceOf(RelationshipStateConflictError);
    });

    it('refuses an entity the organization does not hold, and a last day before today, as a grant does', async () => {
      const store = granted();
      await expect(
        changeWith(store).execute({
          relationshipId: RELATIONSHIP_ID,
          entityIds: ['00000000-0000-0000-0000-0000000000ff'],
          expiresOn: null,
          organizationId: CLIENT_ID,
        }),
      ).rejects.toBeInstanceOf(GrantInvalidError);
      await expect(
        changeWith(store).execute({
          relationshipId: RELATIONSHIP_ID,
          entityIds: [],
          expiresOn: { date: '2026-12-02', timezone: CHISINAU },
          organizationId: CLIENT_ID,
        }),
      ).rejects.toBeInstanceOf(ExpiryBeforeTodayError);
      expect(store.rows[0].entityScope).toEqual([ENTITY_ID]);
    });

    it('is the client’s act alone', async () => {
      await expect(
        changeWith(granted()).execute({
          relationshipId: RELATIONSHIP_ID,
          entityIds: [],
          expiresOn: null,
          organizationId: FIRM_ID,
        }),
      ).rejects.toBeInstanceOf(InsufficientRoleError);
    });
  });

  it('declines a pending request with its reason, and refuses a second answer', async () => {
    const store = new FakeAdvisorRelationshipStore();
    const decline = new DeclineAdvisorRequest(store, new FakeRelationshipAnnouncements());
    await expect(
      decline.execute({ relationshipId: RELATIONSHIP_ID, reason: 'We work with another firm.', organizationId: CLIENT_ID }),
    ).resolves.toMatchObject({ state: 'declined', declineReason: 'We work with another firm.' });
    await expect(
      decline.execute({ relationshipId: RELATIONSHIP_ID, reason: null, organizationId: CLIENT_ID }),
    ).rejects.toBeInstanceOf(RelationshipStateConflictError);
  });

  it('revokes active access, and refuses revoking a request still pending', async () => {
    const pending = new RevokeAdvisorAccess(new FakeAdvisorRelationshipStore(), new FakeRelationshipAnnouncements());
    await expect(pending.execute({ relationshipId: RELATIONSHIP_ID, organizationId: CLIENT_ID })).rejects.toBeInstanceOf(
      RelationshipStateConflictError,
    );

    const active = new FakeAdvisorRelationshipStore([aRelationship({ state: RELATIONSHIP_STATE.ACTIVE })]);
    await expect(
      new RevokeAdvisorAccess(active, new FakeRelationshipAnnouncements()).execute({ relationshipId: RELATIONSHIP_ID, organizationId: CLIENT_ID }),
    ).resolves.toMatchObject({ state: 'revoked' });
  });

  it('lets the firm end an engagement or withdraw a pending request, and never the client', async () => {
    const pending = new FakeAdvisorRelationshipStore();
    await expect(
      new EndEngagement(pending, new FakeRelationshipAnnouncements()).execute({ relationshipId: RELATIONSHIP_ID, organizationId: CLIENT_ID }),
    ).rejects.toBeInstanceOf(InsufficientRoleError);
    await expect(
      new EndEngagement(pending, new FakeRelationshipAnnouncements()).execute({ relationshipId: RELATIONSHIP_ID, organizationId: FIRM_ID }),
    ).resolves.toMatchObject({ state: 'ended' });

    const active = new FakeAdvisorRelationshipStore([aRelationship({ state: RELATIONSHIP_STATE.ACTIVE })]);
    await expect(
      new EndEngagement(active, new FakeRelationshipAnnouncements()).execute({ relationshipId: RELATIONSHIP_ID, organizationId: FIRM_ID }),
    ).resolves.toMatchObject({ state: 'ended' });
  });

  describe('what each act tells (task 121.1; FR-203)', () => {
    it('announces a grant with its last day, on the act’s own transaction', async () => {
      const announcements = new FakeRelationshipAnnouncements();
      await grantWith(new FakeAdvisorRelationshipStore(), undefined, announcements).execute({
        relationshipId: RELATIONSHIP_ID,
        entityIds: [ENTITY_ID],
        expiresOn: { date: '2026-12-31', timezone: CHISINAU },
        organizationId: CLIENT_ID,
      });
      expect(announcements.announced).toEqual([
        {
          relationshipId: RELATIONSHIP_ID,
          firmOrganizationId: FIRM_ID,
          clientOrganizationId: CLIENT_ID,
          notice: 'granted',
          expiresOn: { date: '2026-12-31', timezone: CHISINAU },
          daysRemaining: 0,
        },
      ]);
    });

    it('announces a change, a decline, a revocation and an ending each by its own notice', async () => {
      const told = async (act: (announcements: FakeRelationshipAnnouncements) => Promise<unknown>) => {
        const announcements = new FakeRelationshipAnnouncements();
        await act(announcements);
        return announcements.announced.map((change) => change.notice);
      };
      const active = () => new FakeAdvisorRelationshipStore([aRelationship({ state: RELATIONSHIP_STATE.ACTIVE })]);
      await expect(
        told((a) =>
          changeWith(active(), undefined, a).execute({
            relationshipId: RELATIONSHIP_ID,
            entityIds: [ENTITY_ID],
            expiresOn: null,
            organizationId: CLIENT_ID,
          }),
        ),
      ).resolves.toEqual(['changed']);
      await expect(
        told((a) =>
          new DeclineAdvisorRequest(new FakeAdvisorRelationshipStore(), a).execute({
            relationshipId: RELATIONSHIP_ID,
            reason: null,
            organizationId: CLIENT_ID,
          }),
        ),
      ).resolves.toEqual(['declined']);
      await expect(
        told((a) => new RevokeAdvisorAccess(active(), a).execute({ relationshipId: RELATIONSHIP_ID, organizationId: CLIENT_ID })),
      ).resolves.toEqual(['revoked']);
      await expect(
        told((a) => new EndEngagement(active(), a).execute({ relationshipId: RELATIONSHIP_ID, organizationId: FIRM_ID })),
      ).resolves.toEqual(['ended']);
    });

    it('announces nothing for an act refused', async () => {
      const announcements = new FakeRelationshipAnnouncements();
      await expect(
        new RevokeAdvisorAccess(new FakeAdvisorRelationshipStore(), announcements).execute({
          relationshipId: RELATIONSHIP_ID,
          organizationId: CLIENT_ID,
        }),
      ).rejects.toBeInstanceOf(RelationshipStateConflictError);
      expect(announcements.announced).toEqual([]);
    });
  });

  it('answers not-found for a relationship the organization is no side of', async () => {
    await expect(
      new RevokeAdvisorAccess(new FakeAdvisorRelationshipStore([]), new FakeRelationshipAnnouncements()).execute({
        relationshipId: RELATIONSHIP_ID,
        organizationId: CLIENT_ID,
      }),
    ).rejects.toBeInstanceOf(RelationshipNotFoundError);
  });

  it('refuses the loser of two racing acts rather than applying it over the winner', async () => {
    const store = new FakeAdvisorRelationshipStore([aRelationship({ state: RELATIONSHIP_STATE.ACTIVE })]);
    const findFirst = store.findRelationship.bind(store);
    // The row is read active, then another act ends it before this one's guarded write.
    store.findRelationship = async (id) => {
      const read = await findFirst(id);
      store.rows[0] = { ...store.rows[0], state: RELATIONSHIP_STATE.ENDED };
      return read;
    };
    await expect(
      new RevokeAdvisorAccess(store, new FakeRelationshipAnnouncements()).execute({ relationshipId: RELATIONSHIP_ID, organizationId: CLIENT_ID }),
    ).rejects.toBeInstanceOf(RelationshipStateConflictError);
    expect(store.rows[0].state).toBe('ended');
  });
});
