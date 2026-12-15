import { PERSONAL_DATA_CATEGORY, type DataSubjectRequestRecord } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import {
  DATA_REQUEST_SUBJECT,
  TICKET_REFERENCE_SHAPE,
  categoriesBeside,
  dataRequestBodyOf,
  dataRequestFieldsOf,
  withCategory,
  type DataRequestSubject,
} from './data-request-fields';

const ZONE = 'Europe/Chisinau';
const RECORD: DataSubjectRequestRecord = {
  id: '6f0d7d4e-5f1c-4a55-9a51-3f5c1c2b0a01',
  reference: 'SR-000042',
  kind: 'erasure',
  receivedOn: { date: '2026-11-02', timezone: ZONE },
  dueOn: { date: '2026-12-02', timezone: ZONE },
  fulfilledOn: { date: '2026-11-20', timezone: ZONE },
  late: false,
  categories: ['profile', 'sessions'],
  retained: ['support_requests'],
  recordedAt: Date.UTC(2026, 10, 20, 9),
  corrects: null,
  replacedAt: null,
};
const TICKET: DataRequestSubject = { kind: DATA_REQUEST_SUBJECT.TICKET, reference: 'SR-000042' };
const CORRECTION: DataRequestSubject = { kind: DATA_REQUEST_SUBJECT.RECORD, record: RECORD };

describe('the data-request form’s fields (task 196)', () => {
  it('opens on the request’s reference alone, and on everything a record to correct says', () => {
    expect(dataRequestFieldsOf(TICKET)).toEqual({
      reference: 'SR-000042',
      kind: '',
      fulfilledOn: '',
      categories: [],
      retained: [],
    });
    expect(dataRequestFieldsOf(CORRECTION)).toEqual({
      reference: 'SR-000042',
      kind: 'erasure',
      fulfilledOn: '2026-11-20',
      categories: ['profile', 'sessions'],
      retained: ['support_requests'],
    });
  });

  it('sends what was kept with an erasure, and drops it under any other kind', () => {
    const fields = dataRequestFieldsOf(CORRECTION);
    expect(dataRequestBodyOf({ fields, subject: CORRECTION })).toEqual({
      reference: 'SR-000042',
      kind: 'erasure',
      fulfilledOn: '2026-11-20',
      categories: ['profile', 'sessions'],
      retained: ['support_requests'],
      corrects: RECORD.id,
    });
    expect(dataRequestBodyOf({ fields: { ...fields, kind: 'access' }, subject: CORRECTION })?.retained).toEqual([]);
  });

  it('names no record to correct for a request’s first record, and trims a typed reference', () => {
    const body = dataRequestBodyOf({
      fields: { reference: ' SR-000043 ', kind: 'access', fulfilledOn: '2026-12-14', categories: ['profile'], retained: [] },
      subject: TICKET,
    });
    expect(body).toMatchObject({ reference: 'SR-000043', corrects: null });
  });

  it('sends nothing while no kind is chosen', () => {
    expect(dataRequestBodyOf({ fields: dataRequestFieldsOf(TICKET), subject: TICKET })).toBeNull();
  });

  it('offers one set what the other has not taken', () => {
    const offered = categoriesBeside(['profile', 'exports']);
    expect(offered).toHaveLength(Object.values(PERSONAL_DATA_CATEGORY).length - 2);
    expect(offered).not.toContain('profile');
    expect(offered).not.toContain('exports');
  });

  it('keeps a set in the vocabulary’s order, whatever order it was ticked in', () => {
    const ticked = withCategory({ chosen: ['sessions'], category: 'profile', ticked: true });
    expect(ticked).toEqual(['profile', 'sessions']);
    expect(withCategory({ chosen: ticked, category: 'sessions', ticked: false })).toEqual(['profile']);
  });

  it.each([
    ['SR-000042', true],
    [' sr-000042 ', true],
    ['SR-42', false],
    ['000042', false],
    ['SR-000042x', false],
  ])('reads %s as a reference: %s', (typed, expected) => {
    expect(TICKET_REFERENCE_SHAPE.test(typed)).toBe(expected);
  });
});
