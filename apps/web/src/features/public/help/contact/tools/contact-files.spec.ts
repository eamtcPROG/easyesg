import { describe, expect, it } from 'vitest';
import { ATTACH_REFUSAL, withChosen, type WeighedFile } from './contact-files';

const MB = 1024 * 1024;
const pdf = (name: string, size = 1000): WeighedFile => ({ name, size, kind: 'pdf' });

/** Task 237: what S-34 adds of a choice, and the first file it names as refused. */
describe('the files S-34 holds (task 237)', () => {
  it('adds every chosen file of an admitted kind, in order', () => {
    expect(withChosen({ held: [pdf('a.pdf')], chosen: [pdf('b.pdf'), pdf('c.pdf')] })).toEqual({
      held: [pdf('a.pdf'), pdf('b.pdf'), pdf('c.pdf')],
      refused: null,
    });
  });

  it('names a file of no admitted kind, and still adds the next one that fits', () => {
    const { held, refused } = withChosen({ held: [], chosen: [{ name: 'a.exe', size: 10, kind: null }, pdf('b.pdf')] });
    expect(held.map((file) => file.name)).toEqual(['b.pdf']);
    expect(refused).toEqual({ name: 'a.exe', why: ATTACH_REFUSAL.KIND });
  });

  it('refuses a sixth file', () => {
    const five = ['1', '2', '3', '4', '5'].map((name) => pdf(`${name}.pdf`));
    const { held, refused } = withChosen({ held: five, chosen: [pdf('6.pdf')] });
    expect(held).toHaveLength(5);
    expect(refused).toEqual({ name: '6.pdf', why: ATTACH_REFUSAL.TOO_MANY });
  });

  it('admits exactly 20 MB together and refuses a byte past it, keeping the smaller file that still fits', () => {
    expect(withChosen({ held: [pdf('a.pdf', 15 * MB)], chosen: [pdf('b.pdf', 5 * MB)] }).refused).toBeNull();
    const { held, refused } = withChosen({ held: [pdf('a.pdf', 15 * MB)], chosen: [pdf('b.pdf', 5 * MB + 1), pdf('c.pdf', MB)] });
    expect(held.map((file) => file.name)).toEqual(['a.pdf', 'c.pdf']);
    expect(refused).toEqual({ name: 'b.pdf', why: ATTACH_REFUSAL.TOO_LARGE });
  });
});
