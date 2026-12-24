import styles from '../styles/support-access.module.css';

/** One fact of a request, as the operator wrote it. */
export interface RequestDetail {
  readonly term: string;
  readonly value: string | null;
}

/**
 * What a request says about itself — its ticket, its reason, who made it (tasks 67.9, 288) — as terms and their values.
 * **A fact the request does not carry is not drawn**: a grant given with a request to support has no reason of its own
 * (task 238), the request being its reason. In `components/shared/` because the running bar and the waiting card both
 * draw it.
 */
export function RequestDetails({ entries }: { readonly entries: readonly RequestDetail[] }) {
  return (
    <dl className={styles.details}>
      {entries.map(({ term, value }) =>
        value === null ? null : (
          <div key={term} className={styles.detail}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ),
      )}
    </dl>
  );
}
