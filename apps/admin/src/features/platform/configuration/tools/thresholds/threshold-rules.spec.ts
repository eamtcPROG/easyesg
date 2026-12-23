import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APPLICABILITY_CONDITION } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { ROMANIAN } from '~/test/romanian-format';
import {
  NEW_THRESHOLD,
  readDraftedThresholds,
  readThresholds,
  sameThresholdRule,
  thresholdsPayload,
  type ThresholdRule,
} from './threshold-rules';

/** The thresholds the platform ships: every shape a rule takes today, so what is proven is the set in force. */
const SEED = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../../../../../../../config/seed/disclosure-applicability.vsme.json'),
    'utf8',
  ),
) as { readonly rules: readonly Record<string, unknown>[] };
const payload = { rules: SEED.rules };
const base = readThresholds({ payload, format: ROMANIAN });
const drafted = (rules: readonly unknown[]) => readDraftedThresholds({ payload: { rules }, base, format: ROMANIAN });

describe('the thresholds in the table', () => {
  it('go back out exactly as they were read', () => {
    expect(base.length).toBeGreaterThan(0);
    expect(thresholdsPayload({ rules: base, format: ROMANIAN })).toEqual(payload);
  });

  it('keep the names of the rules in force, a changed one taking its own', () => {
    const [first, second, ...rest] = SEED.rules;
    const changed = { ...first, condition: { ...(first.condition as object), threshold: '60' } };
    expect(drafted([changed, second, ...rest]).map((item) => item.id)).toEqual(base.map((item) => item.id));
  });

  it('name a rule the draft adds, and miss one it takes out', () => {
    const [, ...rest] = SEED.rules;
    const items = drafted([...rest, { elements: ['Another'], condition: { kind: 'is_true', elementKey: 'Asked' } }]);
    expect(items.map((item) => item.id)).not.toContain(base[0].id);
    expect(items.at(-1)?.id).toMatch(/^drafted-/u);
  });

  it('read a draft saved half written', () => {
    expect(drafted([{ elements: [], condition: {} }])[0].value).toEqual(NEW_THRESHOLD);
    expect(readThresholds({ payload: {}, format: ROMANIAN })).toEqual([]);
  });
});

describe('two rules that say the same', () => {
  const rule: ThresholdRule = { ...NEW_THRESHOLD, elements: ['A', 'B'], question: 'Q', threshold: '50', members: ['m', 'n'] };
  const same = (one: Partial<ThresholdRule>, other: Partial<ThresholdRule>) =>
    sameThresholdRule({ a: { ...rule, ...one }, b: { ...rule, ...one, ...other }, format: ROMANIAN });

  it('are compared by what their kind uses, whatever the order', () => {
    const number = { kind: APPLICABILITY_CONDITION.NUMERIC_AT_LEAST };
    expect(same(number, { threshold: '50,0', members: [] })).toBe(true);
    expect(same(number, { threshold: '51' })).toBe(false);
    const within = { kind: APPLICABILITY_CONDITION.MEMBER_WITHIN };
    expect(same(within, { members: ['n', 'm'], threshold: '' })).toBe(true);
    expect(same(within, { members: ['m'] })).toBe(false);
    expect(same({}, { question: 'R' })).toBe(false);
    expect(same({}, { elements: ['A'] })).toBe(false);
    expect(same({ kind: APPLICABILITY_CONDITION.ANY_ROW_ANSWERED, anyOf: ['x'] }, { anyOf: ['y'] })).toBe(false);
  });
});
