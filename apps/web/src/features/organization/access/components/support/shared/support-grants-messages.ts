/**
 * S-16's *Support access* namespace, declared once (task 238).
 *
 * **In `support/shared/` because more than one sibling reads it**: the region's section, its list's entry and reads,
 * its pager and its three states.
 */
export const SUPPORT_GRANTS_MESSAGES = 'organization.access.support' as const;

