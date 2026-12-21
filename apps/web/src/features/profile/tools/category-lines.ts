import { NOTIFICATION_CATEGORY, type NotificationCategoryKey } from '@easyesg/contracts';

/**
 * What each category a reader may switch off sends them, as the leaf of `profile.notifications.about` that says it
 * (task 289). The name beside it is the api's; this is what the name leaves out, said only on this screen.
 *
 * **Partial, because which categories may be switched off is configuration** (A-17): one an operator makes optional
 * tomorrow is drawn with its name alone rather than not at all.
 */
export const CATEGORY_LINE = {
  [NOTIFICATION_CATEGORY.MANUAL_REMINDER]: 'manual_reminder',
  [NOTIFICATION_CATEGORY.REPORT_UPDATE]: 'report_update',
  [NOTIFICATION_CATEGORY.OUTSTANDING_REPORT]: 'outstanding_report',
  [NOTIFICATION_CATEGORY.REPORT_DEADLINE]: 'report_deadline',
  [NOTIFICATION_CATEGORY.EXPORT_FINISHED]: 'export_finished',
} as const satisfies Partial<Record<NotificationCategoryKey, string>>;

export type CategoryLine = (typeof CATEGORY_LINE)[keyof typeof CATEGORY_LINE];

export const categoryLine = (category: NotificationCategoryKey): CategoryLine | null =>
  (CATEGORY_LINE as Partial<Record<NotificationCategoryKey, CategoryLine>>)[category] ?? null;
