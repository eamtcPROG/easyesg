import { describe, expect, it } from 'vitest';
import { PROBLEM_TYPE } from '@easyesg/contracts';
import { API_OUTCOME } from './api-outcome';
import {
  CLIENT_NAME_MAX,
  advisorRefusalOf,
  outcomeRefusesAdvisorEntry,
  refusalFromSearch,
  refusalQuery,
} from './advisor-refusal';

const problem = (extensions?: Record<string, unknown>) => ({
  type: PROBLEM_TYPE.AdvisorAccessRefused,
  status: 403,
  ...(extensions === undefined ? {} : { extensions }),
});

describe('the advisor refusal, from the api to S-37 (task 267)', () => {
  /** The wire's six literals, as the api's `ADVISOR_ACCESS_STANDING` spells them — a copy by hand, held here. */
  it.each(['pending', 'declined', 'revoked', 'expired', 'ended', 'outside_staff_scope'])(
    'reads the standing %s as the api sends it, and back from S-37’s address',
    (standing) => {
      const refusal = advisorRefusalOf(problem({ standing }));
      expect(refusal).toEqual({ standing, clientName: null });
      expect(refusalFromSearch(Object.fromEntries(new URLSearchParams(refusalQuery(refusal))))).toEqual(refusal);
    },
  );

  it('is recognised by its type, never by its status', () => {
    expect(outcomeRefusesAdvisorEntry({ status: API_OUTCOME.Problem, problem: problem() })).toBe(true);
    expect(
      outcomeRefusesAdvisorEntry({
        status: API_OUTCOME.Problem,
        problem: { type: PROBLEM_TYPE.InsufficientRole, status: 403 },
      }),
    ).toBe(false);
    expect(outcomeRefusesAdvisorEntry({ status: API_OUTCOME.Unreachable })).toBe(false);
  });

  it('reads the standing and the name, and nothing it cannot check', () => {
    expect(advisorRefusalOf(problem({ standing: 'expired', organizationName: '  Brutăria Lina ' }))).toEqual({
      standing: 'expired',
      clientName: 'Brutăria Lina',
    });
    expect(advisorRefusalOf(problem({ standing: 'ended', organizationName: 7 }))).toEqual({
      standing: 'ended',
      clientName: null,
    });
    expect(advisorRefusalOf(problem({ standing: 'gone' }))).toBeNull();
    expect(advisorRefusalOf(problem())).toBeNull();
  });

  it('writes the address S-37 reads back, the name encoded', () => {
    const refusal = { standing: 'revoked', clientName: 'Lina & Fiii SRL' } as const;
    const query = refusalQuery(refusal);

    expect(query).toBe('refused=revoked&client=Lina+%26+Fiii+SRL');
    expect(refusalFromSearch(Object.fromEntries(new URLSearchParams(query)))).toEqual(refusal);
    expect(refusalQuery({ standing: 'pending', clientName: null })).toBe('refused=pending');
    expect(refusalQuery(null)).toBe('');
  });

  it('reads an edited address as no reason, or no name, rather than trusting it', () => {
    expect(refusalFromSearch({ refused: 'invented' })).toBeNull();
    expect(refusalFromSearch({})).toBeNull();
    expect(refusalFromSearch({ refused: ['revoked', 'ended'], client: ['', 'x'] })).toEqual({
      standing: 'revoked',
      clientName: null,
    });
    expect(refusalFromSearch({ refused: 'revoked', client: 'x'.repeat(CLIENT_NAME_MAX + 50) })?.clientName).toHaveLength(
      CLIENT_NAME_MAX,
    );
  });
});
