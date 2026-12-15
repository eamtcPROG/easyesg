/**
 * S-47's namespace, declared once (task 250.1). **In `shared/` because more than one sibling reads it**: the loading
 * state, the heading, the counts, the list and its parts, the reminder and the states — and the route's title.
 */
export const MONITOR_PROGRESS_MESSAGES = 'monitor.progress' as const;
