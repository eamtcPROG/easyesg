/** A set of open rows with one of them turned: closed if it stood open, open if it did not. */
export const toggled = (held: ReadonlySet<string>, id: string): ReadonlySet<string> => {
  const next = new Set(held);
  if (!next.delete(id)) next.add(id);
  return next;
};
