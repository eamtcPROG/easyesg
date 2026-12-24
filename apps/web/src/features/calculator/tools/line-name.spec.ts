import { describe, expect, it } from 'vitest';
import { lineName } from './line-name';

const sourceName = (key: string) => `source:${key}`;

describe('lineName (task 291)', () => {
  it('is the reporter’s own name where they gave one, and the source’s where they did not', () => {
    expect(lineName({ line: { description: 'Ovens and boiler', sourceKey: 'natural_gas' }, sourceName })).toBe('Ovens and boiler');
    expect(lineName({ line: { description: null, sourceKey: 'natural_gas' }, sourceName })).toBe('source:natural_gas');
  });
});
