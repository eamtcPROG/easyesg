import { DISCLOSURE_KIND } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { isAnsweredByNumber, isAnsweredByText, isAnsweredByYesOrNo } from './answered-by';

/** Which questions a rule may be written on (task 295): one offered here and never answered so would never hold. */
const answeredBy = (test: (question: { readonly kind: (typeof DISCLOSURE_KIND)[keyof typeof DISCLOSURE_KIND] }) => boolean) =>
  Object.values(DISCLOSURE_KIND).filter((kind) => test({ kind }));

describe('how a question is answered, to a rule', () => {
  it('counts a quantity, a sum of money and a percentage as numbers, and a year as none', () => {
    expect(answeredBy(isAnsweredByNumber).sort()).toEqual(['monetary', 'numeric', 'percent']);
  });

  it('looks for an address in text alone, and for a yes in a yes or no', () => {
    expect(answeredBy(isAnsweredByText).sort()).toEqual(['text', 'text_block']);
    expect(answeredBy(isAnsweredByYesOrNo)).toEqual(['boolean']);
  });
});
