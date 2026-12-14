import { describe, expect, it } from 'vitest';
import {
  SUPPORT_VIEW,
  dataRequestsApiPath,
  readSupportRequestsSearch,
  supportRequestsApiPath,
  supportRequestsViewOf,
  withSupportRequestsPage,
  withSupportRequestsPageSize,
  withSupportRequestsStatus,
  withSupportView,
} from './support-requests-search';

describe('A-22’s address (task 239)', () => {
  it('keeps a status, a page past the first and an offered size, and drops anything else', () => {
    expect(readSupportRequestsSearch({ status: 'answered', page: '3', onpage: 50 })).toEqual({
      status: 'answered',
      page: 3,
      onpage: 50,
    });
    expect(readSupportRequestsSearch({ status: 'pending', page: 1, onpage: 7 })).toEqual({});
    expect(readSupportRequestsSearch({ page: 'two' })).toEqual({});
  });

  it('asks the api for every status on the first page by default, and for the status named otherwise', () => {
    expect(supportRequestsApiPath(supportRequestsViewOf({}))).toBe('/admin/support-requests?page=1&onpage=25');
    expect(supportRequestsApiPath(supportRequestsViewOf({ status: 'closed', page: 2, onpage: 100 }))).toBe(
      '/admin/support-requests?page=2&onpage=100&status=closed',
    );
  });

  it('starts at the first page when the status or the size changes, and keeps the rest', () => {
    expect(withSupportRequestsStatus({ status: 'open', page: 4, onpage: 50 }, 'answered')).toEqual({
      status: 'answered',
      onpage: 50,
    });
    expect(withSupportRequestsStatus({ status: 'open', page: 4 }, null)).toEqual({});
    expect(withSupportRequestsPageSize({ status: 'open', page: 4 }, 100)).toEqual({ status: 'open', onpage: 100 });
    expect(withSupportRequestsPage({ status: 'open' }, 2)).toEqual({ status: 'open', page: 2 });
  });

  // Task 196: the second list, which no status narrows.
  it('holds the data requests’ list, and drops a status beside it', () => {
    expect(readSupportRequestsSearch({ view: 'data', status: 'answered', page: '2' })).toEqual({ view: 'data', page: 2 });
    expect(readSupportRequestsSearch({ view: 'requests', status: 'answered' })).toEqual({ status: 'answered' });
    expect(readSupportRequestsSearch({ view: 'reports' })).toEqual({});
  });

  it('opens the other list at its first page, keeping the size alone', () => {
    expect(withSupportView({ status: 'open', page: 4, onpage: 50 }, SUPPORT_VIEW.DATA)).toEqual({ view: 'data', onpage: 50 });
    expect(withSupportView({ view: 'data', page: 2 }, SUPPORT_VIEW.REQUESTS)).toEqual({});
  });

  it('asks for a page of the data requests, and keeps that list when the page or the size changes', () => {
    expect(dataRequestsApiPath({ page: 2, pageSize: 50 })).toBe('/admin/data-subject-requests?page=2&onpage=50');
    expect(withSupportRequestsPage({ view: 'data' }, 2)).toEqual({ view: 'data', page: 2 });
    expect(withSupportRequestsPageSize({ view: 'data', page: 2 }, 100)).toEqual({ view: 'data', onpage: 100 });
  });
});
