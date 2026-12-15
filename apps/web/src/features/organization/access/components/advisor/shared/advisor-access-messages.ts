/**
 * S-16's *Advisor access* namespace, declared once (task 119).
 *
 * **In `advisor/shared/` because more than one sibling reads it**: the region's section and loading state, its list's
 * entry and controls, its two states and its four dialogues.
 */
export const ADVISOR_ACCESS_MESSAGES = 'organization.access.advisor' as const;
