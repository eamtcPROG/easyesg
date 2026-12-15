/**
 * The night's finding on the partitioned append-only stores: the series it lands in (task 262; §12.5.6's task-262 row).
 *
 * **A gauge, read as it is, with no rule**, as task 249's disagreement gauge is: each night's count is the whole answer,
 * and above zero a store's default partition holds a row no ranged partition took — a write past the quarter the job
 * keeps ahead, or before a store's first partition — which is never moved. **Labelled by store**, a table's name, which
 * says nothing about any organization or person.
 */
export const DEFAULT_PARTITION_ROWS = {
  name: 'easyesg_audit_default_partition_rows',
  description: 'Rows in a partitioned append-only store’s default partition at the last nightly count; above zero is a finding.',
  /** The one attribute: the store, schema-qualified. */
  storeLabel: 'store',
} as const;
