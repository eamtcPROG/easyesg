import {
  DATA_SUBJECT_REQUEST_KIND,
  PERSONAL_DATA_CATEGORY,
  type DataSubjectRequestFacts,
} from '../models/data-subject-request.model';
import { categoriesFit, dueOn, fulfilledLate, statesTheSame } from './data-subject-request';

const CHISINAU = 'Europe/Chisinau';
const { PROFILE, SESSIONS, SUPPORT_REQUESTS } = PERSONAL_DATA_CATEGORY;
const { ACCESS, ERASURE, PORTABILITY, RECTIFICATION } = DATA_SUBJECT_REQUEST_KIND;

const facts = (over: Partial<DataSubjectRequestFacts> = {}): DataSubjectRequestFacts => ({
  reference: 'SR-000196',
  kind: ACCESS,
  receivedOn: { date: '2026-12-01', timezone: CHISINAU },
  fulfilledOn: { date: '2026-12-14', timezone: CHISINAU },
  categories: [PROFILE],
  retained: [],
  ...over,
});

describe('a data-subject request’s record (task 196)', () => {
  it.each([ACCESS, RECTIFICATION, PORTABILITY])('%s names what it was carried out on and keeps nothing', (kind) => {
    expect(categoriesFit({ kind, categories: [PROFILE], retained: [] })).toBe(true);
    expect(categoriesFit({ kind, categories: [], retained: [] })).toBe(false);
    expect(categoriesFit({ kind, categories: [PROFILE], retained: [SUPPORT_REQUESTS] })).toBe(false);
  });

  it('an erasure always names what it kept, and may have had nothing to erase', () => {
    expect(categoriesFit({ kind: ERASURE, categories: [PROFILE, SESSIONS], retained: [SUPPORT_REQUESTS] })).toBe(true);
    expect(categoriesFit({ kind: ERASURE, categories: [], retained: [SUPPORT_REQUESTS] })).toBe(true);
    expect(categoriesFit({ kind: ERASURE, categories: [PROFILE], retained: [] })).toBe(false);
  });

  it('refuses a category both erased and kept', () => {
    expect(categoriesFit({ kind: ERASURE, categories: [PROFILE], retained: [PROFILE, SUPPORT_REQUESTS] })).toBe(false);
  });

  it('is in time through the thirtieth day after it arrived, and late from the next, across a month and a year', () => {
    const received = { receivedOn: { date: '2026-12-05', timezone: CHISINAU } };
    expect(dueOn(received)).toEqual({ date: '2027-01-04', timezone: CHISINAU });
    const on = (date: string) => fulfilledLate({ ...received, fulfilledOn: { date, timezone: CHISINAU } });
    expect([on('2026-12-05'), on('2027-01-04'), on('2027-01-05')]).toEqual([false, false, true]);
  });

  it('tells a correction that changes nothing from one that changes any of it', () => {
    expect(statesTheSame(facts(), facts())).toBe(true);
    const changed: Partial<DataSubjectRequestFacts>[] = [
      { reference: 'SR-000197' },
      { kind: PORTABILITY },
      { receivedOn: { date: '2026-12-02', timezone: CHISINAU } },
      { fulfilledOn: { date: '2026-12-13', timezone: CHISINAU } },
      { categories: [PROFILE, SESSIONS] },
      { retained: [SUPPORT_REQUESTS] },
    ];
    for (const change of changed) expect({ change, same: statesTheSame(facts(), facts(change)) }).toEqual({ change, same: false });
  });
});
