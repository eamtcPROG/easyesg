import type { MonitorRelationship, ReportRequest } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import {
  ANSWER_FILTER,
  DEFAULT_REQUESTS_VIEW,
  REQUEST_PANEL,
  applyRequestsView,
  askRequest,
  askableClients,
  fieldsOf,
  readPanelRequest,
  readRequestPanel,
  readRequestsView,
  requestPanelHref,
  requestsViewQuery,
  termsRequest,
} from './report-requests';

const request = (id: string, clientName: string, namedAt: number | null): ReportRequest => ({
  id,
  relationshipId: `rel-${id}`,
  clientOrganizationId: `org-${id}`,
  clientName,
  fiscalYear: 2026,
  scope: 'basic',
  dueDate: { date: '2027-04-30', timezone: 'Europe/Chisinau' },
  requestedAt: 0,
  namedAt,
});

describe('S-46’s view (task 247.2)', () => {
  it('reads the view from the address, an unknown facet reading as none', () => {
    expect(readRequestsView({})).toEqual(DEFAULT_REQUESTS_VIEW);
    expect(readRequestsView({ answer: 'named', q: ' Livada ', page: '2', onpage: '50' })).toEqual({
      answer: 'named',
      q: 'Livada',
      page: 2,
      pageSize: 50,
    });
    expect(readRequestsView({ answer: 'overdue', page: '-1' })).toEqual(DEFAULT_REQUESTS_VIEW);
  });

  it('writes the bare path for the default view and only what differs otherwise', () => {
    expect(requestsViewQuery(DEFAULT_REQUESTS_VIEW)).toBe('');
    expect(requestsViewQuery({ ...DEFAULT_REQUESTS_VIEW, answer: ANSWER_FILTER.AWAITING, q: 'Moara' })).toBe(
      'answer=awaiting&q=Moara',
    );
  });

  it('filters by the answer and the client’s name, keeping the api’s order', () => {
    const requests = [request('a', 'Livada de Aur', null), request('b', 'Moara Veche', 1), request('c', 'Livada Nouă', 2)];
    const named = applyRequestsView({ requests, view: { ...DEFAULT_REQUESTS_VIEW, answer: ANSWER_FILTER.NAMED } });
    expect(named.rows.map((row) => row.id)).toEqual(['b', 'c']);
    const awaiting = applyRequestsView({ requests, view: { ...DEFAULT_REQUESTS_VIEW, answer: ANSWER_FILTER.AWAITING } });
    expect(awaiting.rows.map((row) => row.id)).toEqual(['a']);
    const searched = applyRequestsView({ requests, view: { ...DEFAULT_REQUESTS_VIEW, q: 'livada' } });
    expect(searched).toMatchObject({ matched: 2, total: 3 });
  });
});

describe('what an ask and a change send (task 247.2)', () => {
  const client = (id: string, state: MonitorRelationship['state']): MonitorRelationship => ({
    id,
    clientOrganizationId: `org-${id}`,
    clientName: `Client ${id}`,
    invitedEmail: null,
    state,
    expiresOn: null,
    requestedAt: 0,
    stateChangedAt: 0,
  });

  it('offers the clients whose access is granted, and nothing else', () => {
    const clients = [client('1', 'active'), client('2', 'pending'), client('3', 'active'), client('4', 'expired')];
    expect(askableClients(clients).map((entry) => entry.relationshipId)).toEqual(['1', '3']);
  });

  it('sends the day alone, the year read from four digits, and nothing while a field is missing', () => {
    const fields = { fiscalYear: ' 2026 ', scope: 'basic_and_comprehensive', dueDate: '2027-04-30' } as const;
    expect(termsRequest(fields)).toEqual({ fiscalYear: 2026, scope: 'basic_and_comprehensive', dueDate: '2027-04-30' });
    expect(termsRequest({ ...fields, fiscalYear: '26' })).toBeNull();
    expect(termsRequest({ ...fields, scope: '' })).toBeNull();
    expect(termsRequest({ ...fields, dueDate: '' })).toBeNull();
  });

  it('asks the clients ticked, in the order offered, and nothing with none ticked', () => {
    const clients = askableClients([client('1', 'active'), client('2', 'active'), client('3', 'active')]);
    const fields = { fiscalYear: '2026', scope: 'basic', dueDate: '2027-04-30' } as const;
    expect(askRequest({ fields, clients, chosen: { '3': true, '1': true, '2': false } })?.relationshipIds).toEqual(['1', '3']);
    expect(askRequest({ fields, clients, chosen: {} })).toBeNull();
  });

  it('opens a change with the request as it stands', () => {
    expect(fieldsOf(request('a', 'Livada', null))).toEqual({ fiscalYear: '2026', scope: 'basic', dueDate: '2027-04-30' });
  });
});

describe('S-46’s dialogues in the address (task 247.2)', () => {
  const pathname = '/en/monitor/requests';

  it('reads the dialogue and the request it is about, and no request beside the ask', () => {
    expect(readRequestPanel(new URLSearchParams('panel=ask'))).toBe(REQUEST_PANEL.ASK);
    expect(readRequestPanel(new URLSearchParams('panel=review'))).toBeNull();
    expect(readPanelRequest(new URLSearchParams('panel=change&request=q-1'))).toBe('q-1');
    expect(readPanelRequest(new URLSearchParams('panel=ask&request=q-1'))).toBeNull();
    expect(readPanelRequest(new URLSearchParams('panel=withdraw&request='))).toBeNull();
  });

  it('opens and closes a dialogue keeping the view, the request travelling with it alone', () => {
    expect(requestPanelHref({ pathname, search: '?answer=named', panel: REQUEST_PANEL.WITHDRAW, request: 'q-1' })).toBe(
      `${pathname}?answer=named&panel=withdraw&request=q-1`,
    );
    expect(requestPanelHref({ pathname, search: '?answer=named&panel=withdraw&request=q-1', panel: null })).toBe(
      `${pathname}?answer=named`,
    );
    expect(requestPanelHref({ pathname, search: '', panel: REQUEST_PANEL.ASK, request: 'q-1' })).toBe(`${pathname}?panel=ask`);
  });
});
