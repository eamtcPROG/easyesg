import { describe, expect, it } from 'vitest';
import { personInitials } from './person-initials';

const of = (name: string) => personInitials({ name, locale: 'ro' });

describe('personInitials (task 289)', () => {
  it('takes the first letter of the first word and of the last', () => {
    expect(of('Ana Rusu')).toBe('AR');
    expect(of('Ana Maria Rusu')).toBe('AR');
    expect(of('ștefan țurcanu')).toBe('ȘȚ');
    expect(of('Ana')).toBe('A');
  });

  it('takes none from an address, which stands for a name nobody gave (UX-137)', () => {
    expect(of('ana@example.md')).toBe('');
  });

  it('passes over a word that is no name', () => {
    expect(of('Ana Rusu (2)')).toBe('AR');
    expect(of('  ')).toBe('');
  });
});
