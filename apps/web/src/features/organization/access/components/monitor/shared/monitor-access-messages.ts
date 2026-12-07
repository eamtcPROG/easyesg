/**
 * S-16's *Monitoring access* namespace, declared once (task 246.2).
 *
 * **In `monitor/shared/` because more than one sibling reads it**: the region's section and loading state, its list's
 * entry and controls, its two states, its three dialogues and the record of openings.
 */
export const MONITOR_ACCESS_MESSAGES = 'organization.access.monitor' as const;
