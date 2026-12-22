import { describe, expect, it } from 'vitest';
import {
  FIRST_LOG_PAGE,
  SUPPORT_ACCESS_VIEW,
  grantApiPath,
  logApiPath,
  logViewOf,
  readSupportAccessSearch,
  supportAccessViewOf,
  withEntry,
  withGrant,
  withLogPage,
  withLogPageSize,
  withModule,
  withReport,
  withSupportAccessView,
  withoutRequestForm,
} from './support-access-search';

const ORGANIZATION = '0192a000-0000-7000-8000-000000000001';
const REQUEST = '0192a000-0000-7000-8000-000000000002';
const REPORT = '0192a000-0000-7000-8000-000000000003';
const ENTRY = '0192a000-0000-7000-8000-000000000004';

describe('A-07’s address (task 67.9)', () => {
  it('keeps what it understands and drops the rest, writing no default', () => {
    expect(readSupportAccessSearch({})).toEqual({});
    expect(
      readSupportAccessSearch({ organization: ORGANIZATION, entry: 'not-an-id', module: 'B3' }),
    ).toEqual({ organization: ORGANIZATION });
    expect(readSupportAccessSearch({ view: 'log', page: '3' })).toEqual({ view: 'log', page: 3 });
    expect(readSupportAccessSearch({ view: 'log', page: '1' })).toEqual({ view: 'log' });
  });

  it('opens on the access, whose view is never written, and each view holds nothing of the other’s (task 294)', () => {
    expect(supportAccessViewOf({})).toBe('access');
    expect(readSupportAccessSearch({ view: 'access', page: '3', onpage: '50' })).toEqual({});
    expect(readSupportAccessSearch({ view: 'log', request: REQUEST, report: REPORT })).toEqual({ view: 'log' });
    expect(withSupportAccessView(SUPPORT_ACCESS_VIEW.ACCESS)).toEqual({});
    expect(withSupportAccessView(SUPPORT_ACCESS_VIEW.LOG)).toEqual({ view: 'log' });
  });

  it('opens the log for an address naming one of its entries, as such an address did before the views', () => {
    expect(readSupportAccessSearch({ entry: ENTRY })).toEqual({ view: 'log', entry: ENTRY });
    expect(readSupportAccessSearch({ entry: ENTRY, page: '2', organization: ORGANIZATION })).toEqual({
      view: 'log',
      entry: ENTRY,
      page: 2,
    });
  });

  it('drops a module without its report and a report without its grant', () => {
    expect(readSupportAccessSearch({ report: REPORT, module: 'B3' })).toEqual({});
    expect(readSupportAccessSearch({ request: REQUEST, module: 'B3' })).toEqual({ request: REQUEST });
    expect(readSupportAccessSearch({ request: REQUEST, report: REPORT, module: 'B3' })).toEqual({
      request: REQUEST,
      report: REPORT,
      module: 'B3',
    });
  });

  it('refuses a module that is not a letter and a number, since it becomes part of a path', () => {
    expect(readSupportAccessSearch({ request: REQUEST, report: REPORT, module: '../B3' })).toEqual({
      request: REQUEST,
      report: REPORT,
    });
  });

  it('holds one panel: a grant being read closes the request form', () => {
    expect(readSupportAccessSearch({ organization: ORGANIZATION, request: REQUEST })).toEqual({ request: REQUEST });
    expect(withGrant({ organization: ORGANIZATION }, REQUEST)).toEqual({ request: REQUEST });
  });

  it('closes what an opening replaces', () => {
    const reading = { request: REQUEST, report: REPORT, module: 'B3' };
    expect(withReport(reading, null)).toEqual({ request: REQUEST });
    expect(withModule(reading, null)).toEqual({ request: REQUEST, report: REPORT });
    expect(withGrant(reading, null)).toEqual({});
    expect(withoutRequestForm({ organization: ORGANIZATION })).toEqual({});
  });

  it('keeps an offered page size and drops the default and anything else (task 170)', () => {
    expect(readSupportAccessSearch({ view: 'log', onpage: '100' })).toEqual({ view: 'log', onpage: 100 });
    expect(readSupportAccessSearch({ view: 'log', onpage: 50 })).toEqual({ view: 'log', onpage: 50 });
    expect(readSupportAccessSearch({ view: 'log', onpage: '25' })).toEqual({ view: 'log' });
    expect(readSupportAccessSearch({ view: 'log', onpage: '-1' })).toEqual({ view: 'log' });
    expect(readSupportAccessSearch({ view: 'log', onpage: '40' })).toEqual({ view: 'log' });
  });

  it('resolves the log’s view, and its first page as the log first stands', () => {
    expect(logViewOf({})).toEqual({ page: 1, pageSize: 25 });
    expect(logViewOf({ page: 3, onpage: 100 })).toEqual({ page: 3, pageSize: 100 });
    // What the in-progress and grant regions read: the same key as the log's own when its tab is opened.
    expect(FIRST_LOG_PAGE).toEqual(logViewOf(withSupportAccessView(SUPPORT_ACCESS_VIEW.LOG)));
  });

  it('closes the open entry when the log moves, since it is looked up on the page being shown', () => {
    const open = { view: 'log', entry: ENTRY, page: 2, onpage: 50 } as const;
    expect(withLogPage(open, 3)).toEqual({ view: 'log', page: 3, onpage: 50 });
    expect(withLogPage(open, 1)).toEqual({ view: 'log', onpage: 50 });
    expect(withLogPageSize(open, 100)).toEqual({ view: 'log', onpage: 100 });
    expect(withLogPageSize(open, 25)).toEqual({ view: 'log' });
    expect(withEntry({ view: 'log', page: 2 }, ENTRY)).toEqual({ view: 'log', page: 2, entry: ENTRY });
    expect(withEntry(open, null)).toEqual({ view: 'log', page: 2, onpage: 50 });
  });

  it('names the api’s paths, escaping every segment it did not write', () => {
    expect(logApiPath({ page: 2, pageSize: 50 })).toBe('/admin/support-access?page=2&onpage=50');
    expect(logApiPath(logViewOf({}))).toBe('/admin/support-access?page=1&onpage=25');
    const scope = { organizationId: ORGANIZATION, requestId: REQUEST };
    expect(grantApiPath(scope)).toBe(
      `/admin/organizations/${ORGANIZATION}/support-access/${REQUEST}/reports`,
    );
    expect(grantApiPath({ ...scope, reportId: REPORT })).toBe(
      `/admin/organizations/${ORGANIZATION}/support-access/${REQUEST}/reports/${REPORT}/modules`,
    );
    expect(grantApiPath({ ...scope, reportId: REPORT, module: 'B3' })).toBe(
      `/admin/organizations/${ORGANIZATION}/support-access/${REQUEST}/reports/${REPORT}/modules/B3`,
    );
  });
});
