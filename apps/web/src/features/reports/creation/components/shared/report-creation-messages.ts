/**
 * S-39's namespace, declared once (task 134). This `shared/` admits what more than one of the flow's siblings reads:
 * the section, its loading state, the heading, the decisions and every state arm read this one.
 */
export const REPORT_CREATION_MESSAGES = 'organization.reports.create' as const;
