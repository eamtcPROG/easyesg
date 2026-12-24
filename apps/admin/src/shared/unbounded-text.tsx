import type { ReactNode } from 'react';

/**
 * Text of no known length in a table's column (task 294) — an organization's name, an address: it wraps between its
 * words, and a word longer than the column breaks inside itself rather than widening the column past the table.
 *
 * **A least width of its own**, or a column that may break anywhere would be squeezed to a letter by its neighbours.
 * It is wider on a phone, where the table scrolls whatever is done and nothing is gained by breaking a word.
 *
 * **In `shared/` on that folder's admission test**: both contexts' lists name organizations and people.
 */
export function UnboundedText({ children }: { readonly children: ReactNode }) {
  return <span className="inline-block min-w-36 [overflow-wrap:anywhere] md:min-w-22">{children}</span>;
}
