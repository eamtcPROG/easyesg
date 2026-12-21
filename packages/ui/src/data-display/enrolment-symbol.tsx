import { QRCodeSVG } from 'qrcode.react';
import styles from './enrolment-code.module.css';

/**
 * An `otpauth://` Key Uri drawn as a QR symbol — half of the Enrolment code (§11.5, task 143), and a part of its own
 * since task 289: S-28 lays the symbol and the key out in two boxes with a sentence between them, which `EnrolmentCode`'s
 * one row cannot hold. **Whatever draws this draws `EnrolmentKey` too** — beside the secret, never instead of it.
 *
 * ## Dark modules on a light ground, in both schemes
 *
 * The symbol paints `currentColor` over a transparent ground, and the stylesheet sets both from
 * `--enrolment-code-module` and `--enrolment-code-ground` — a pair that does **not** follow the
 * scheme, on purpose (project owner, 13 Sep 2026). A camera reads this, not a person, and ISO/IEC
 * 18004 makes decoding a reflectance-reversed symbol an optional capability: light modules on a dark
 * ground are unreadable to every scanner that omits it. `tokens.css` carries that reason beside the
 * pair. The library's own defaults are `#000000` on `#FFFFFF` — colour literals, which
 * `packages/ui/CLAUDE.md` keeps out of every file but `tokens.css`.
 *
 * ## No `'use client'`
 *
 * `QRCodeSVG` calls `useMemo` and `forwardRef` and no other React API, and React 19.2.8's server
 * build exports both — read from both packages' source on 13 Sep 2026, not assumed. So a Server
 * Component can render this, and a directive would repeat `Button`'s defect: a client boundary with
 * no hook, browser API or handler of its own to justify it. Re-read `qrcode.react` when its pin moves.
 */
export interface EnrolmentSymbolProps {
  /** The Key Uri the symbol encodes. */
  readonly uri: string;
  /**
   * The symbol's accessible name, heard in place of the squares. A `string` rather than a node
   * because it becomes an attribute, and a screen reader cannot navigate inside one.
   */
  readonly label: string;
}

/**
 * **`M`, not the library's default `L`.** A symbol photographed off a screen meets glare, moiré and a
 * refresh line; `M` recovers 15% of its codewords where `L` recovers 7%. `boostLevel`, on by default,
 * raises it further whenever that costs no extra version.
 */
const ERROR_CORRECTION = 'M';

/**
 * ISO/IEC 18004's quiet zone — four modules of ground on every side, which is how a scanner finds
 * the finder patterns at all. The library draws none by default, so without this the plate's edge
 * would be the symbol's edge.
 */
const QUIET_ZONE_MODULES = 4;

export function EnrolmentSymbol({ uri, label }: EnrolmentSymbolProps) {
  return (
    <QRCodeSVG
      value={uri}
      level={ERROR_CORRECTION}
      marginSize={QUIET_ZONE_MODULES}
      fgColor="currentColor"
      bgColor="transparent"
      aria-label={label}
      className={styles.symbol}
    />
  );
}
