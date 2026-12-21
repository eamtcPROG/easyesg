import type { ReactNode, Ref } from 'react';
import styles from '../styles/credentials.module.css';

/**
 * One credential at rest, as `EasyESG Identity.dc.html` draws S-28 (task 169; OQ-19 closed 24 Sep 2026): its name
 * with a state chip, one line saying where it stands, its trigger at the far end — and, below, the body the trigger
 * opens in place.
 *
 * **In `components/shared/` on one test: more than one sibling reads it** — `password/` and `factor/`. The linked
 * identities are not a row but a group of them under one heading, which is why `providers/` draws its own.
 *
 * **This application's, not the inventory's** (UX-89 as amended 14 Sep 2026): only S-28 draws it today. A-19 shares
 * S-28's shape, and the day the console takes the rows this moves to `packages/ui` with §8.1's states designed —
 * never copied across. It takes colour, space and type from the token cascade only and owns no text.
 *
 * **The trigger is a disclosure button, not a mode switch**: it carries `aria-expanded` and names the body with
 * `aria-controls`, and the body follows it in reading order, so a keyboard reader tabs from the trigger into the form
 * it opened with no focus moved for them. `rowBodyId` is how a trigger and the body agree on that id.
 *
 * **The open row is outlined in the accent** (task 289), so a reader who scrolled into a long step still sees which
 * credential it belongs to. A state the row carries at rest — the recovery codes run out — is a body and not an open
 * row, which is why `open` is said rather than read off `children`.
 */
export interface CredentialRowProps {
  /** The region key — the row's landmark id, and the stem of its body's. */
  readonly id: string;
  readonly heading: ReactNode;
  /** A `StatusChip`, beside the heading rather than in it, so the region's name stays the credential's. */
  readonly status?: ReactNode;
  /** Where the credential stands, in one line; absent where its read did not resolve. */
  readonly description?: ReactNode;
  /** The row's triggers; none where the row cannot act — its read did not resolve. */
  readonly triggers?: ReactNode;
  /** What a trigger opened, or a standing state the row carries at rest (the recovery codes run out). */
  readonly children?: ReactNode;
  /** Whether a trigger has opened the row. */
  readonly open?: boolean;
  /** Drawn edge to edge between the summary and the body — the second factor's steps. */
  readonly strip?: ReactNode;
  /** The heading, for a flow that hands focus back to its row once it is over. */
  readonly headingRef?: Ref<HTMLHeadingElement>;
}

export const rowBodyId = (id: string): string => `${id}-body`;

export function CredentialRow({
  id,
  heading,
  status,
  description,
  triggers,
  children,
  open = false,
  strip,
  headingRef,
}: CredentialRowProps) {
  const headingId = `${id}-heading`;

  return (
    <section id={id} className={styles.row} data-open={open ? '' : undefined} aria-labelledby={headingId}>
      <div className={styles.rowSummary}>
        <div className={styles.rowIdentity}>
          <div className={styles.rowName}>
            {/* Focusable from code alone, which is what `headingRef` is for. */}
            <h2 id={headingId} ref={headingRef} tabIndex={-1} className={styles.rowHeading}>
              {heading}
            </h2>
            {status}
          </div>
          {description ? <p className={styles.rowDescription}>{description}</p> : null}
        </div>
        {triggers ? <div className={styles.rowTriggers}>{triggers}</div> : null}
      </div>
      {strip ? <div className={styles.rowStrip}>{strip}</div> : null}
      {children ? (
        <div id={rowBodyId(id)} className={styles.rowBody}>
          {children}
        </div>
      ) : null}
    </section>
  );
}
