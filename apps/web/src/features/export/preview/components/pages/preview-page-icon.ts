import { BadgeCheck, FileText, List, TriangleAlert, type LucideIcon } from 'lucide-react';
import { PREVIEW_PAGE, type PreviewPage } from '../../tools/preview';

/** What stands before each of the document's own pages, where a module's page shows its reference (task 291). */
export const PREVIEW_PAGE_ICON: Readonly<Record<PreviewPage, LucideIcon>> = {
  [PREVIEW_PAGE.COVER]: FileText,
  [PREVIEW_PAGE.CONTENTS]: List,
  [PREVIEW_PAGE.OMISSIONS]: TriangleAlert,
  [PREVIEW_PAGE.PROVENANCE]: BadgeCheck,
};
