import { AddClientLoading } from '@/features/monitor/add/components/section/add-client-loading';

/** S-45's **loading — initial** (§8.1), its own so S-44's heading is not drawn over the form (`add-client-loading.tsx`). */
export default function AddClientRouteLoading() {
  return <AddClientLoading />;
}
