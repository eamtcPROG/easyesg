import { describe, expect, it } from 'vitest';
import {
  readSupportRequestsSearch,
  supportRequestsApiPath,
  supportRequestsViewOf,
  withSupportRequestsPage,
  withSupportRequestsPageSize,
  withSupportRequestsStatus,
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
});
