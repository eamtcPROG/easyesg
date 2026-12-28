/**
 * The address S-02's waiting page asks about, read from its request — checked, never cast; `null` for anything else.
 *
 * **Named by the page, not proven by it** (task 308): the grant sealed in this browser's cookie is the proof, and the
 * address only has to be the one that grant was issued for, so that a page still waiting for an earlier registration is
 * not signed in as a later one.
 */
export function readWaitingAddress(body: unknown): string | null {
  if (typeof body !== 'object' || body === null || !('email' in body)) return null;
  return typeof body.email === 'string' && body.email.length > 0 ? body.email : null;
}
