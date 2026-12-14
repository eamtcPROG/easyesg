import { DataSubjectRequestTicketUnknownError, RequesterHasNoAccountError } from '../errors/support.errors';
import type { MemberDataRead } from '../interfaces/member-data.interface';
import { DATA_SUBJECT_REQUEST_KIND, PERSONAL_DATA_CATEGORY } from '../models/data-subject-request.model';
import type { MemberData } from '../models/member-export.model';
import { FakeDataSubjectRequestStore } from '../testing/data-subject-request-store.fake';
import { MEMBER } from '../testing/member-data.fixture';
import { ExportMemberData } from './export-member-data.use-case';

const { PROFILE, MEMBERSHIPS, CHANGE_HISTORY } = PERSONAL_DATA_CATEGORY;
const CHISINAU = 'Europe/Chisinau';
const TICKET = 'SR-000198';
const OPERATOR = 'operator-1';

/** 01:30 on 14 December in Chișinău, still the 13th in UTC. */
const NOW = new Date('2026-12-13T23:30:00Z');

const over = (read: { readonly member: MemberData | null } | null = { member: MEMBER }) => {
  const store = new FakeDataSubjectRequestStore(() => NOW);
  if (read !== null) store.tickets.set(TICKET, new Date('2026-12-01T09:00:00Z'));
  const reads: MemberDataRead[] = [];
  const members = {
    read: (query: MemberDataRead) => {
      reads.push(query);
      return Promise.resolve(read);
    },
  };
  return {
    store,
    reads,
    make: () => new ExportMemberData(members, store, () => NOW).execute({ reference: TICKET, operatorId: OPERATOR }),
  };
};

describe('exporting a member’s data (task 198)', () => {
  it('answers the ticket’s sender’s data and records the request with what the file holds, today in Chișinău', async () => {
    const { store, reads, make } = over();
    const made = await make();

    expect(made).toEqual({ recordId: store.records[0].id, member: MEMBER, generatedAt: NOW });
    expect(reads).toEqual([{ reference: TICKET, operatorId: OPERATOR }]);
    expect(store.records).toEqual([
      expect.objectContaining({
        reference: TICKET,
        kind: DATA_SUBJECT_REQUEST_KIND.PORTABILITY,
        receivedOn: { date: '2026-12-01', timezone: CHISINAU },
        fulfilledOn: { date: '2026-12-14', timezone: CHISINAU },
        categories: [PROFILE, MEMBERSHIPS, CHANGE_HISTORY],
        retained: [],
        corrects: null,
      }),
    ]);
  });

  it('makes the file again under the record that stands, adding none', async () => {
    const { store, make } = over();
    const first = await make();
    const second = await make();
    expect(second).toMatchObject({ recordId: first.recordId, member: MEMBER });
    expect(store.records).toHaveLength(1);
  });

  it('refuses a ticket with no account behind it, and records nothing', async () => {
    const { store, make } = over({ member: null });
    await expect(make()).rejects.toBeInstanceOf(RequesterHasNoAccountError);
    expect(store.records).toEqual([]);
  });

  it('refuses a reference no ticket carries, and one purged since it was read', async () => {
    await expect(over(null).make()).rejects.toBeInstanceOf(DataSubjectRequestTicketUnknownError);
    const { store, make } = over();
    store.tickets.clear();
    await expect(make()).rejects.toBeInstanceOf(DataSubjectRequestTicketUnknownError);
    expect(store.records).toEqual([]);
  });
});
