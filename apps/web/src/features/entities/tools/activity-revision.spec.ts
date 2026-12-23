import type { NaceCodeMatch } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { acceptClearSuccessors, clearSuccessor, isSuperseded, replaceActivity } from './activity-revision';

const inForce = (code: string): NaceCodeMatch => ({ key: `2.1:${code}`, code, label: `Activitatea ${code}`, successors: null });
const earlier = (code: string, ...became: string[]): NaceCodeMatch => ({
  key: `2:${code}`,
  code,
  label: `Activitatea veche ${code}`,
  successors: became.map((next) => ({ key: `2.1:${next}`, code: next, label: `Activitatea ${next}` })),
});

const SOFTWARE = earlier('62.01', '62.10');
const RESTAURANTS = earlier('56.10', '56.11', '56.12');
const UNKNOWN = earlier('99.98');
const BREAD = inForce('10.71');

describe('a code of an earlier revision', () => {
  it('is one the api names successors for, an empty list included', () => {
    expect([SOFTWARE, RESTAURANTS, UNKNOWN, BREAD].map(isSuperseded)).toEqual([true, true, true, false]);
  });

  it('has a clear successor only where it became one activity', () => {
    expect([SOFTWARE, RESTAURANTS, UNKNOWN, BREAD].map(clearSuccessor)).toEqual([inForce('62.10'), null, null, null]);
  });
});

describe('acceptClearSuccessors', () => {
  it('replaces each clear one in its place and leaves the rest as they are', () => {
    expect(acceptClearSuccessors([RESTAURANTS, SOFTWARE, BREAD, UNKNOWN])).toEqual([
      RESTAURANTS,
      inForce('62.10'),
      BREAD,
      UNKNOWN,
    ]);
  });

  it('adds nothing twice where the entity already holds what a code became, or two became one', () => {
    expect(acceptClearSuccessors([inForce('62.10'), SOFTWARE, earlier('62.09', '62.10')])).toEqual([inForce('62.10')]);
  });
});

describe('replaceActivity', () => {
  it('puts the chosen successor where the split code stood', () => {
    expect(replaceActivity({ activities: [RESTAURANTS, BREAD], replaced: '2:56.10', chosen: '2.1:56.12' })).toEqual([
      inForce('56.12'),
      BREAD,
    ]);
  });

  it('drops the old code where the entity already holds the chosen one', () => {
    expect(
      replaceActivity({ activities: [inForce('56.11'), RESTAURANTS], replaced: '2:56.10', chosen: '2.1:56.11' }),
    ).toEqual([inForce('56.11')]);
  });

  it('changes nothing for a code the old one did not become', () => {
    expect(replaceActivity({ activities: [RESTAURANTS], replaced: '2:56.10', chosen: '2.1:10.71' })).toEqual([RESTAURANTS]);
  });
});
