import { NOTIFICATION_CATEGORY, type NotificationCategoryKey } from '@easyesg/contracts';
import {
  Bell,
  Briefcase,
  CalendarClock,
  FileClock,
  FileDown,
  FilePenLine,
  Landmark,
  MessageSquareText,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';

/**
 * What stands for each category in a list of them (task 289) — decoration, since the category's name is written beside
 * it. A category with none of its own takes the bell, so one an operator lets into the centre tomorrow is still drawn:
 * which categories travel in-app is configuration (`centre-categories.ts`).
 *
 * **In `shared/` beside `notification-item.tsx`**, its one reader, which S-26's list and the panel's both draw.
 */
const ICON: Readonly<Partial<Record<NotificationCategoryKey, LucideIcon>>> = {
  [NOTIFICATION_CATEGORY.INVITATION]: UserPlus,
  [NOTIFICATION_CATEGORY.MANUAL_REMINDER]: MessageSquareText,
  [NOTIFICATION_CATEGORY.REPORT_UPDATE]: FilePenLine,
  [NOTIFICATION_CATEGORY.OUTSTANDING_REPORT]: FileClock,
  [NOTIFICATION_CATEGORY.REPORT_DEADLINE]: CalendarClock,
  [NOTIFICATION_CATEGORY.EXPORT_FINISHED]: FileDown,
  [NOTIFICATION_CATEGORY.ADVISOR_RELATIONSHIP]: Briefcase,
  [NOTIFICATION_CATEGORY.MONITORING_RELATIONSHIP]: Landmark,
};

export function NoticeIcon({
  category,
  className,
}: {
  readonly category: NotificationCategoryKey;
  readonly className?: string;
}) {
  const Icon = ICON[category] ?? Bell;
  return <Icon className={className} aria-hidden="true" />;
}
