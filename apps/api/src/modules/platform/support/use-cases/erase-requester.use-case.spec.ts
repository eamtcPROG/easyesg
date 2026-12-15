import {
  DataSubjectRequestTicketUnknownError,
  RequesterAlreadyErasedError,
  RequesterLastAdministratorError,
  SupportRequestNotFoundError,
} from '../errors/support.errors';
import type { RequesterHoldingsRead } from '../interfaces/requester-holdings.interface';
import { DATA_SUBJECT_REQUEST_KIND, PERSONAL_DATA_CATEGORY } from '../models/data-subject-request.model';
import type { RequesterHoldings } from '../models/requester-erasure.model';
import { FakeDataSubjectRequestStore } from '../testing/data-subject-request-store.fake';
import { EraseRequester } from './erase-requester.use-case';
import { PreviewRequesterErasure } from './preview-requester-erasure.use-case';

const { PROFILE, MEMBERSHIPS, SESSIONS, PREFERENCES, NOTIFICATIONS, CONSENTS, SUPPORT_REQUESTS, CHANGE_HISTORY } =
  PERSONAL_DATA_CATEGORY;
const CHISINAU = 'Europe/Chisinau';
const TICKET = 'SR-000197';
const OPERATOR = 'operator-1';

/** 01:30 on 14 December in Chișinău, still the 13th in UTC. */
const NOW = new Date('2026-12-13T23:30:00Z');

const HELD: RequesterHoldings = {
  sentSignedIn: true,
  hasAccount: true,
  organizations: [],
  invited: false,
  notified: false,
  kept: [CHANGE_HISTORY],
};

const HELD_BACK: RequesterHoldings = {
  ...HELD,
  organizations: [{ name: 'Alfa SRL', administered: true, hasOtherMembers: true, hasOtherAdministrators: false }],
};

const over = (held: RequesterHoldings | null = HELD) => {
  const store = new FakeDataSubjectRequestStore(() => NOW);
  if (held !== null) store.tickets.set(TICKET, new Date('2026-12-01T09:00:00Z'));
  const reads: RequesterHoldingsRead[] = [];
  const holdings = {
    read: (query: RequesterHoldingsRead) => {
      reads.push(query);
      return Promise.resolve(held);
    },
  };
  const asked = { reference: TICKET, operatorId: OPERATOR };
  return {
    store,
    reads,
    erase: () => new EraseRequester(holdings, store, () => NOW).execute(asked),
    preview: () => new PreviewRequesterErasure(holdings, store).execute(asked),
  };
};

describe('erasing a requester (task 197)', () => {
  it('erases the ticket’s sender and records it with what went, what was kept and today in Chișinău', async () => {
    const { store, reads, erase } = over();
    const record = await erase();

    expect(record).toMatchObject({
      reference: TICKET,
      kind: DATA_SUBJECT_REQUEST_KIND.ERASURE,
      receivedOn: { date: '2026-12-01', timezone: CHISINAU },
      fulfilledOn: { date: '2026-12-14', timezone: CHISINAU },
      categories: [PROFILE, MEMBERSHIPS, SESSIONS, PREFERENCES, NOTIFICATIONS, CONSENTS],
      retained: [SUPPORT_REQUESTS, CHANGE_HISTORY],
      corrects: null,
    });
    expect(store.erased).toEqual([TICKET]);
    expect(reads).toEqual([{ reference: TICKET, operatorId: OPERATOR }]);
    // No mail to forget, so no job to forget it.
    expect(store.forgotten).toEqual([]);
  });

  it('has the worker forget the jobs the erasure found, under the record’s id', async () => {
    const { store, erase } = over();
    store.erasures.set(TICKET, { heldBackBy: [], jobIds: ['identity.password_reset.requested/1'] });
    const record = await erase();
    expect(store.forgotten).toEqual([{ recordId: record.id, jobIds: ['identity.password_reset.requested/1'] }]);
  });

  it('refuses where the person is an organization’s only administrator and others are members, erasing nothing', async () => {
    const { store, erase } = over(HELD_BACK);
    await expect(erase()).rejects.toBeInstanceOf(RequesterLastAdministratorError);
    expect(store.erased).toEqual([]);
    expect(store.records).toEqual([]);
  });

  it('takes the database’s refusal over its own reading, and records nothing', async () => {
    const { store, erase } = over();
    store.erasures.set(TICKET, { heldBackBy: ['organization-1'], jobIds: [] });
    await expect(erase()).rejects.toBeInstanceOf(RequesterLastAdministratorError);
    expect(store.records).toEqual([]);
  });

  it('refuses a second erasure on one ticket, and erases nothing again', async () => {
    const { store, erase } = over();
    await erase();
    await expect(erase()).rejects.toBeInstanceOf(RequesterAlreadyErasedError);
    expect(store.erased).toEqual([TICKET]);
    expect(store.records).toHaveLength(1);
  });

  it('refuses a reference no ticket carries, and one purged since it was read', async () => {
    await expect(over(null).erase()).rejects.toBeInstanceOf(DataSubjectRequestTicketUnknownError);
    const { store, erase } = over();
    store.tickets.clear();
    await expect(erase()).rejects.toBeInstanceOf(DataSubjectRequestTicketUnknownError);
    expect(store.records).toEqual([]);
  });
});

describe('what an erasure would do (task 197)', () => {
  it('says what goes, what is kept and who holds it back, and does none of it', async () => {
    const { store, preview } = over(HELD_BACK);
    expect(await preview()).toEqual({
      reference: TICKET,
      sentSignedIn: true,
      hasAccount: true,
      recorded: false,
      erases: [PROFILE, MEMBERSHIPS, SESSIONS, PREFERENCES, NOTIFICATIONS, CONSENTS],
      keeps: [SUPPORT_REQUESTS, CHANGE_HISTORY],
      heldBackBy: ['Alfa SRL'],
      leavesEmpty: [],
    });
    expect(store.erased).toEqual([]);
  });

  it('says where an erasure is already on record', async () => {
    const { erase, preview } = over();
    await erase();
    expect(await preview()).toMatchObject({ recorded: true });
  });

  it('answers no ticket by that reference as not found', async () => {
    await expect(over(null).preview()).rejects.toBeInstanceOf(SupportRequestNotFoundError);
  });
});
