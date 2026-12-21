import type { ReactNode } from 'react';
import { EnrolmentKey } from './enrolment-key';
import { EnrolmentSymbol } from './enrolment-symbol';
import styles from './enrolment-code.module.css';

/**
 * Enrolment code — a **§11.5 inventory addition** under Data display (UX-89, task 143): an
 * `otpauth://` Key Uri drawn as a QR symbol **beside** the base32 secret it encodes. Its consumers
 * are credential screens — S-28's enrolment, and A-19's re-enrolment — and a one-off in any of them
 * is the defect UX-89 names.
 *
 * ## Beside, never instead of
 *
 * The scan is the fast path for a phone. The typed secret is the path for a desktop authenticator, a
 * screen reader, and a person entering the key on a device that cannot see this screen — so the
 * secret renders in every arm and the symbol only adds to it. Neither is the other's fallback, which
 * is why there is no "show the key instead" control to design.
 *
 * ## States (§8.1 subset, UX-90 — designed before the first instance)
 *
 * - **ready** — the symbol, then the heading, the secret and the help.
 * - **the URI absent** — `uri: null`: the secret and its instructions stand alone. The contract
 *   makes `enrolmentUri` required, so a consumer arrives here only by passing `null` on purpose. It
 *   is an arm rather than a stray `null` check because the words beside the secret are the caller's,
 *   and a heading saying *scan* above no symbol is exactly the false copy this component was added
 *   to end.
 * - **loading** — `EnrolmentCodeLoading`, its own file over this stylesheet.
 *
 * Not applicable: **empty**, since an offer without a secret is not an offer; **error**, since an
 * encoder that cannot encode a URI this product minted is a defect rather than a state (§11.5); and
 * read-only, offline, pending and success, which describe a region that writes where this one shows
 * a value.
 *
 * Its two halves are parts of their own — `EnrolmentSymbol`, which says why its colours ignore the scheme, and
 * `EnrolmentKey` — for a screen that sets them out itself (S-28, task 289).
 */
export interface EnrolmentCodeProps {
  /** The Key Uri the symbol encodes, or `null` for the arm where there is none. */
  readonly uri: string | null;
  /** The base32 secret. Rendered in every arm: typing it is a path of its own, not a fallback. */
  readonly secret: string;
  /** What the reader is asked to do, in the caller's words — which must be true of the arm. */
  readonly heading: ReactNode;
  /** One or two sentences after the secret (UX-17). */
  readonly help: ReactNode;
  /**
   * The symbol's accessible name, heard in place of the squares. A `string` rather than a node
   * because it becomes an attribute, and a screen reader cannot navigate inside one.
   */
  readonly symbolLabel: string;
}

export function EnrolmentCode({ uri, secret, heading, help, symbolLabel }: EnrolmentCodeProps) {
  return (
    <div className={styles.code}>
      {uri === null ? null : <EnrolmentSymbol uri={uri} label={symbolLabel} />}
      <div className={styles.manual}>
        <p className="t-label">{heading}</p>
        <EnrolmentKey secret={secret} />
        <p className="t-caption">{help}</p>
      </div>
    </div>
  );
}
