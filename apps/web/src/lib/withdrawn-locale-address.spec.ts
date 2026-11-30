import { describe, expect, it } from 'vitest';
import { withdrawnLocaleAddress } from './withdrawn-locale-address';

const offered = ['ro', 'en'] as const;

describe('withdrawnLocaleAddress', () => {
  it('sends a withdrawn locale’s address to the source locale’s, unprefixed', () => {
    expect(withdrawnLocaleAddress({ pathname: '/ru/reports/1/b3', offered })).toBe('/reports/1/b3');
  });

  it('sends a withdrawn locale’s home to the source locale’s home', () => {
    expect(withdrawnLocaleAddress({ pathname: '/ru', offered })).toBe('/');
    expect(withdrawnLocaleAddress({ pathname: '/ru/', offered })).toBe('/');
  });

  it('leaves an offered locale’s address alone', () => {
    expect(withdrawnLocaleAddress({ pathname: '/en/reports', offered })).toBeNull();
  });

  it('leaves the source locale’s unprefixed address alone', () => {
    expect(withdrawnLocaleAddress({ pathname: '/reports', offered })).toBeNull();
    expect(withdrawnLocaleAddress({ pathname: '/', offered })).toBeNull();
  });

  it('does not read a segment that merely starts like a locale', () => {
    expect(withdrawnLocaleAddress({ pathname: '/rules', offered })).toBeNull();
  });
});
