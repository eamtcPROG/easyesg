import { describe, expect, it } from 'vitest';
import { PROBLEM_TYPE } from '@easyesg/contracts';
import { API_OUTCOME } from './api-outcome';
import {
  CLIENT_NAME_MAX,
  clientRefusalOf,
  outcomeRefusesClientEntry,
  refusalFromSearch,
  refusalQuery,
} from './client-refusal';

const problem = (extensions?: Record<string, unknown>, type: string = PROBLEM_TYPE.AdvisorAccessRefused) => ({
  type,
  status: 403,
  ...(extensions === undefined ? {} : { extensions }),
});

const monitorProblem = (extensions?: Record<string, unknown>) => problem(extensions, PROBLEM_TYPE.MonitoringAccessRefused);

const roundTrip = (query: string) => refusalFromSearch(Object.fromEntries(new URLSearchParams(query)));

describe('the advisor refusal, from the api to S-37 (task 267)', () => {
  /** The wire's six literals, as the api's `ADVISOR_ACCESS_STANDING` spells them — a copy by hand, held here. */
  it.each(['pending', 'declined', 'revoked', 'expired', 'ended', 'outside_staff_scope'])(
    'reads the standing %s as the api sends it, and back from S-37’s address',
    (standing) => {
      const refusal = clientRefusalOf(problem({ standing }));
      expect(refusal).toEqual({ via: 'advisor', standing, clientName: null });
      expect(roundTrip(refusalQuery(refusal))).toEqual(refusal);
    },
  );

  it('is recognised by its type, never by its status', () => {
    expect(outcomeRefusesClientEntry({ status: API_OUTCOME.Problem, problem: problem() })).toBe(true);
    expect(
      outcomeRefusesClientEntry({
        status: API_OUTCOME.Problem,
        problem: { type: PROBLEM_TYPE.InsufficientRole, status: 403 },
      }),
    ).toBe(false);
    expect(outcomeRefusesClientEntry({ status: API_OUTCOME.Unreachable })).toBe(false);
  });

  it('reads the standing and the name, and nothing it cannot check', () => {
    expect(clientRefusalOf(problem({ standing: 'expired', organizationName: '  Brutăria Lina ' }))).toEqual({
      via: 'advisor',
      standing: 'expired',
      clientName: 'Brutăria Lina',
    });
    expect(clientRefusalOf(problem({ standing: 'ended', organizationName: 7 }))).toEqual({
      via: 'advisor',
      standing: 'ended',
      clientName: null,
    });
    expect(clientRefusalOf(problem({ standing: 'gone' }))).toBeNull();
    expect(clientRefusalOf(problem({ standing: 'no_report_named' }))).toBeNull();
    expect(clientRefusalOf(problem())).toBeNull();
  });

  it('writes the address S-37 reads back, the name encoded and no kind named', () => {
    const refusal = { via: 'advisor', standing: 'revoked', clientName: 'Lina & Fiii SRL' } as const;
    const query = refusalQuery(refusal);

    expect(query).toBe('refused=revoked&client=Lina+%26+Fiii+SRL');
    expect(roundTrip(query)).toEqual(refusal);
    expect(refusalQuery({ via: 'advisor', standing: 'pending', clientName: null })).toBe('refused=pending');
    expect(refusalQuery(null)).toBe('');
  });

  it('reads an edited address as no reason, or no name, rather than trusting it', () => {
    expect(refusalFromSearch({ refused: 'invented' })).toBeNull();
    expect(refusalFromSearch({})).toBeNull();
    expect(refusalFromSearch({ refused: ['revoked', 'ended'], client: ['', 'x'] })).toEqual({
      via: 'advisor',
      standing: 'revoked',
      clientName: null,
    });
    expect(refusalFromSearch({ refused: 'revoked', client: 'x'.repeat(CLIENT_NAME_MAX + 50) })?.clientName).toHaveLength(
      CLIENT_NAME_MAX,
    );
  });
});

describe('the monitor refusal, from the api to S-37 (task 248.2; FR-219 behaviour 3)', () => {
  /** The wire's seven literals, as the api's `MONITOR_ACCESS_STANDING` spells them — a copy by hand, held here. */
  it.each(['pending', 'declined', 'revoked', 'expired', 'ended', 'outside_assignment', 'no_report_named'])(
    'reads the standing %s as the api sends it, and back from S-37’s address',
    (standing) => {
      const refusal = clientRefusalOf(monitorProblem({ standing, organizationName: 'Grădina Sudului SRL' }));
      expect(refusal).toEqual({ via: 'monitor', standing, clientName: 'Grădina Sudului SRL' });
      expect(roundTrip(refusalQuery(refusal))).toEqual(refusal);
    },
  );

  it('is recognised by its type as a refused entry', () => {
    expect(outcomeRefusesClientEntry({ status: API_OUTCOME.Problem, problem: monitorProblem() })).toBe(true);
  });

  it('names its kind in the address, so a standing both kinds share is worded as a monitor’s', () => {
    const query = refusalQuery({ via: 'monitor', standing: 'revoked', clientName: null });
    expect(query).toBe('refused=revoked&via=monitor');
    expect(roundTrip(query)).toEqual({ via: 'monitor', standing: 'revoked', clientName: null });
  });

  it('refuses a standing of the other kind rather than wording it as this one', () => {
    expect(clientRefusalOf(monitorProblem({ standing: 'outside_staff_scope' }))).toBeNull();
    expect(refusalFromSearch({ refused: 'outside_staff_scope', via: 'monitor' })).toBeNull();
    expect(refusalFromSearch({ refused: 'no_report_named' })).toBeNull();
  });
});
