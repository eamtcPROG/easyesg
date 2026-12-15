import {
  DataSubjectRequestAlreadyRecordedError,
  DataSubjectRequestCategoriesError,
  DataSubjectRequestFulfilledBeforeReceivedError,
  DataSubjectRequestFulfilmentInvalidError,
  DataSubjectRequestNotFoundError,
  DataSubjectRequestReplacedError,
  DataSubjectRequestTicketUnknownError,
  DataSubjectRequestUnchangedError,
} from '../errors/support.errors';
import { DATA_SUBJECT_REQUEST_KIND, PERSONAL_DATA_CATEGORY } from '../models/data-subject-request.model';
import { FakeDataSubjectRequestStore } from '../testing/data-subject-request-store.fake';
import { RecordDataSubjectRequest, type RecordDataSubjectRequestCommand } from './record-data-subject-request.use-case';

const { PROFILE, SESSIONS, MEMBERSHIPS } = PERSONAL_DATA_CATEGORY;
const { ACCESS, ERASURE, PORTABILITY } = DATA_SUBJECT_REQUEST_KIND;
const CHISINAU = 'Europe/Chisinau';
const TICKET = 'SR-000196';
const OTHER_TICKET = 'SR-000197';

/** 01:30 on 14 December in Chișinău, still the 13th in UTC. */
const NOW = new Date('2026-12-13T23:30:00Z');

const recording = () => {
  const store = new FakeDataSubjectRequestStore(() => NOW);
  // 00:30 on 1 December in Chișinău, still 30 November in UTC.
  store.tickets.set(TICKET, new Date('2026-11-30T22:30:00Z'));
  store.tickets.set(OTHER_TICKET, new Date('2026-12-10T09:00:00Z'));
  const useCase = new RecordDataSubjectRequest(store, () => NOW);
  const record = (over: Partial<RecordDataSubjectRequestCommand> = {}) =>
    useCase.execute({
      reference: TICKET,
      kind: ACCESS,
      fulfilledOn: '2026-12-14',
      categories: [PROFILE],
      retained: [],
      corrects: null,
      ...over,
    });
  return { store, record };
};

describe('recording a data-subject request (task 196)', () => {
  it('keeps what was stated, with the day the ticket was sent in Chișinău and the categories in one order', async () => {
    const { store, record } = recording();
    const written = await record({ categories: [SESSIONS, PROFILE] });

    expect(written).toEqual({
      id: 'record-1',
      reference: TICKET,
      kind: ACCESS,
      receivedOn: { date: '2026-12-01', timezone: CHISINAU },
      fulfilledOn: { date: '2026-12-14', timezone: CHISINAU },
      categories: [PROFILE, SESSIONS],
      retained: [],
      recordedAt: NOW,
      corrects: null,
      replacedAt: null,
    });
    expect(store.records).toEqual([written]);
  });

  it('refuses a reference no ticket on record carries', async () => {
    const { store, record } = recording();
    await expect(record({ reference: 'SR-999999' })).rejects.toBeInstanceOf(DataSubjectRequestTicketUnknownError);
    expect(store.records).toEqual([]);
  });

  it.each(['2026-12-15', '2026-02-30', '14.12.2026'])('refuses %s as the day it was carried out', async (fulfilledOn) => {
    const { record } = recording();
    await expect(record({ fulfilledOn })).rejects.toBeInstanceOf(DataSubjectRequestFulfilmentInvalidError);
  });

  it('refuses a day before the ticket was sent, and takes that day itself', async () => {
    const { record } = recording();
    await expect(record({ fulfilledOn: '2026-11-30' })).rejects.toBeInstanceOf(
      DataSubjectRequestFulfilledBeforeReceivedError,
    );
    await expect(record({ fulfilledOn: '2026-12-01' })).resolves.toMatchObject({ fulfilledOn: { date: '2026-12-01' } });
  });

  it('refuses categories that do not fit the kind', async () => {
    const { record } = recording();
    await expect(record({ kind: ERASURE })).rejects.toBeInstanceOf(DataSubjectRequestCategoriesError);
  });

  it('refuses a second record for a ticket and kind that stand, and takes another kind for the ticket', async () => {
    const { store, record } = recording();
    await record();
    await expect(record({ categories: [MEMBERSHIPS] })).rejects.toBeInstanceOf(DataSubjectRequestAlreadyRecordedError);
    await record({ kind: PORTABILITY });
    expect(store.records.map(({ kind }) => kind)).toEqual([ACCESS, PORTABILITY]);
  });
});

describe('correcting a record (task 196)', () => {
  it('writes a new record naming the one it corrects, which stays and is marked replaced', async () => {
    const { store, record } = recording();
    const first = await record();
    const second = await record({ corrects: first.id, categories: [PROFILE, MEMBERSHIPS] });

    expect(second.corrects).toEqual({ id: first.id, reference: TICKET, recordedAt: NOW });
    expect(store.records.map(({ id, categories, replacedAt }) => ({ id, categories, replacedAt }))).toEqual([
      { id: first.id, categories: [PROFILE], replacedAt: NOW },
      { id: second.id, categories: [PROFILE, MEMBERSHIPS], replacedAt: null },
    ]);
  });

  it('keeps the arrival day from the record once its ticket is purged', async () => {
    const { store, record } = recording();
    const first = await record();
    store.tickets.delete(TICKET);

    const second = await record({ corrects: first.id, fulfilledOn: '2026-12-13' });
    expect(second.receivedOn).toEqual({ date: '2026-12-01', timezone: CHISINAU });
  });

  it('moves to another ticket on record with that ticket’s day, freeing the first ticket', async () => {
    const { store, record } = recording();
    const first = await record();
    const second = await record({ corrects: first.id, reference: OTHER_TICKET });
    expect(second.receivedOn.date).toBe('2026-12-10');

    await record();
    expect(store.records.filter(({ replacedAt }) => replacedAt === null).map(({ reference }) => reference)).toEqual([
      OTHER_TICKET,
      TICKET,
    ]);
  });

  it('refuses another ticket no longer on record', async () => {
    const { record } = recording();
    const first = await record();
    await expect(record({ corrects: first.id, reference: 'SR-999999' })).rejects.toBeInstanceOf(
      DataSubjectRequestTicketUnknownError,
    );
  });

  it('refuses a record that does not exist, one already replaced, and a correction that changes nothing', async () => {
    const { record } = recording();
    await expect(record({ corrects: 'record-9' })).rejects.toBeInstanceOf(DataSubjectRequestNotFoundError);

    const first = await record();
    await expect(record({ corrects: first.id })).rejects.toBeInstanceOf(DataSubjectRequestUnchangedError);

    await record({ corrects: first.id, fulfilledOn: '2026-12-12' });
    await expect(record({ corrects: first.id, fulfilledOn: '2026-12-11' })).rejects.toBeInstanceOf(
      DataSubjectRequestReplacedError,
    );
  });

  it('refuses a correction onto a ticket and kind another record stands for, writing nothing', async () => {
    const { store, record } = recording();
    await record();
    const portability = await record({ kind: PORTABILITY });
    await expect(record({ corrects: portability.id })).rejects.toBeInstanceOf(DataSubjectRequestAlreadyRecordedError);
    expect(store.records).toHaveLength(2);
  });
});
