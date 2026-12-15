/**
 * A query parameter holding a comma-separated list of keys, as a route narrows what it received (Stage 4's close review,
 * which found two controllers each splitting one by hand). **Each key trimmed, a blank one dropped, cut rather than
 * refused at its bound, where one is given** — `search-term.ts`'s rule, so a hand-edited address reads as the keys it holds rather than a
 * 400 about the address. A parameter given twice arrives as an array, which names no single list and reads as none.
 */
export const commaSeparatedKeys = (input: { readonly raw: unknown; readonly max?: number }): string[] =>
  typeof input.raw === 'string'
    ? input.raw
        .split(',')
        .map((key) => key.trim())
        .filter((key) => key !== '')
        .slice(0, input.max)
    : [];
