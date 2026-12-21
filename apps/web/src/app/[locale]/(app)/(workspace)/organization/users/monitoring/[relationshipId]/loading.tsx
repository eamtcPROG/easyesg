import { RecordLoading } from '@/features/organization/access/components/states/record-loading';
import { ACCESS_TAB } from '@/features/organization/access/tools/access-tabs';

/** The page's own **loading — initial** (§8.1, UX-90), its way back already drawn. */
export default function MonitorAccessLoading() {
  return <RecordLoading tab={ACCESS_TAB.MONITORING} />;
}
