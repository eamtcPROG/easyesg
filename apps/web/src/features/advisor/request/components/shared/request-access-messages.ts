/**
 * S-41's namespace, declared once (task 116.7). **In `shared/` because more than one sibling reads it**: the loading
 * state, the heading, the form and the two states — and the route's title.
 */
export const REQUEST_ACCESS_MESSAGES = 'advisor.request' as const;
