import { accessCodeHash, formatAccessCode, isAccessCodeShaped, mintAccessCode, normaliseAccessCode } from './access-code';

describe('the access code (task 119.5)', () => {
  it('is twelve characters of the alphabet a person can read back, none of I, L, O or U', () => {
    for (let n = 0; n < 200; n += 1) {
      expect(mintAccessCode()).toMatch(/^[0-9A-HJKMNP-TV-Z]{12}$/u);
    }
  });

  it('is shown in three groups of four', () => {
    expect(formatAccessCode('ABCD1234WXYZ')).toBe('ABCD-1234-WXYZ');
  });

  it('reads back whatever case, spacing and separators it was typed with, and the misreadable letters as digits', () => {
    expect(normaliseAccessCode(' abcd-1234 wxyz ')).toBe('ABCD1234WXYZ');
    expect(normaliseAccessCode('O1IL')).toBe('0111');
  });

  it('hashes the code as it was minted, so the grouped, lower-cased and misread forms all name one row', () => {
    const code = '0123ABCD4567';
    const hash = accessCodeHash(code);
    expect(hash).toMatch(/^[0-9a-f]{64}$/u);
    expect(accessCodeHash('o123-abcd-4567')).toBe(hash);
    expect(accessCodeHash(formatAccessCode(code))).toBe(hash);
    expect(accessCodeHash('0123ABCD4568')).not.toBe(hash);
  });

  it('is shaped as a code when twelve characters of the alphabet remain once normalised, and not otherwise', () => {
    expect(isAccessCodeShaped('abcd-1234-wxyz')).toBe(true);
    expect(isAccessCodeShaped(formatAccessCode(mintAccessCode()))).toBe(true);
    expect(isAccessCodeShaped('ABCD-1234-WXY')).toBe(false);
    expect(isAccessCodeShaped('ABCD-1234-WXYZ0')).toBe(false);
    expect(isAccessCodeShaped('ABCD-1234-WXYU')).toBe(false);
    expect(isAccessCodeShaped('')).toBe(false);
  });
});
