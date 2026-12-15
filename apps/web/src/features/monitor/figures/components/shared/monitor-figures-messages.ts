/**
 * S-48's namespace, declared once (task 250.2). **In `shared/` because more than one sibling reads it**: the loading
 * state, the heading, the table and its toolbar, the totals, the columns dialogue and the states — and the route's title.
 */
export const MONITOR_FIGURES_MESSAGES = 'monitor.figures' as const;
