import { expect, it } from 'vitest';
import { toggled } from './toggled';

it('turns one row and leaves the rest, and the set it was given', () => {
  const held = new Set(['a']);
  expect([...toggled(held, 'b')]).toEqual(['a', 'b']);
  expect([...toggled(held, 'a')]).toEqual([]);
  expect([...held]).toEqual(['a']);
});
