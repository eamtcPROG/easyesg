/**
 * **In `cookie-policy/shared/` because every part of the cookie policy reads it** — the section, the cookie table and
 * the browser storage list: the namespace their wording sits under, declared once. The set's own namespace, `legal`,
 * which every document of the set reads, is not this one.
 */
export const COOKIE_POLICY_MESSAGES = 'legal.cookies';
