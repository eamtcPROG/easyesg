/**
 * S-46's namespace, declared once (task 247.2). **In `shared/` because more than one sibling reads it**: the loading
 * state, the heading, the list and its parts, the dialogues and the states — and the route's title.
 */
export const MONITOR_REQUESTS_MESSAGES = 'monitor.requests' as const;
