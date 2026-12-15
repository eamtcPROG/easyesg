/**
 * FR-83 behaviour 4 (182/55): a figure is low-confidence where fewer organizations contributed to it than its metric's
 * threshold — **or where its metric has no threshold set**, since nobody has said what volume makes it reliable.
 */
export function isLowConfidence(input: { readonly threshold: number | undefined; readonly contributing: number }): boolean {
  return input.threshold === undefined || input.contributing < input.threshold;
}
