import type { ReactNode } from 'react';
import { RULES_CELL } from './rules-cell-class';

/** One cell between a row's name and its ⋯ (task 295) — in `shared/` because all three families' rows are made of them. */
export function RulesCell({ end = false, children }: { readonly end?: boolean; readonly children: ReactNode }) {
  return <td className={`${RULES_CELL} min-w-0 ${end ? 'text-end' : 'text-start'}`}>{children}</td>;
}
