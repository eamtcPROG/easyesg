import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import { readCompanyDetailOffers } from './company-detail-offers';

const { get, getList, readActivitySuggestions } = vi.hoisted(() => ({
  get: vi.fn(),
  getList: vi.fn(),
  readActivitySuggestions: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('../api/api-client', () => ({ api: { get, getList } }));
vi.mock('./entities', () => ({ readActivitySuggestions }));
vi.mock('next-intl/server', () => ({
  getMessages: () => Promise.resolve({ vocabulary: { legalForms: { srl: 'Societate cu răspundere limitată' } } }),
}));

const organization = { status: API_OUTCOME.Ok, value: { countryCode: 'MD' }, messages: [] };
const vocabulary = {
  status: API_OUTCOME.Ok,
  value: { items: [{ countryCode: 'MD', legalForms: ['srl'] }], total: 1 },
  messages: [],
};
const unreachable = { status: API_OUTCOME.Unreachable };

describe('readCompanyDetailOffers', () => {
  beforeEach(() => {
    get.mockResolvedValue(organization);
    getList.mockResolvedValue(vocabulary);
    readActivitySuggestions.mockResolvedValue([]);
  });

  it('offers the legal forms of the organization’s country by their names', async () => {
    expect((await readCompanyDetailOffers()).legalForms).toEqual([
      { value: 'srl', label: 'Societate cu răspundere limitată' },
    ]);
  });

  /** The details are optional: what cannot be read is not asked, and the report still starts. */
  it.each([
    ['the organization', () => get.mockResolvedValue(unreachable)],
    ['the legal forms', () => getList.mockResolvedValue(unreachable)],
  ])('offers no legal form where %s could not be read, and fails nothing', async (_, fail) => {
    fail();
    expect((await readCompanyDetailOffers()).legalForms).toEqual([]);
  });
});
