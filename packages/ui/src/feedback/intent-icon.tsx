import { Calculator, CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { CALLOUT_INTENT, type CalloutIntent } from './callout-vocabulary';
import styles from './intent-icon.module.css';

/**
 * A message's icon in its white circle — a part of the Callout and the Banner, not an inventory entry (task 286). Both
 * kept their own copy of the map until then, so a sixth intent would have had to be added twice.
 *
 * Decorative (UX-102): the title the caller writes says what the icon repeats.
 */
// Typed by the vocabulary, so an intent without an icon is a compile error rather than an `undefined` component.
const ICONS: Record<CalloutIntent, typeof Info> = {
  [CALLOUT_INTENT.INFO]: Info,
  [CALLOUT_INTENT.TOOL]: Calculator,
  [CALLOUT_INTENT.SUCCESS]: CircleCheck,
  [CALLOUT_INTENT.WARNING]: TriangleAlert,
  [CALLOUT_INTENT.ERROR]: CircleAlert,
};

export function IntentIcon({
  intent,
  children,
}: {
  readonly intent: CalloutIntent;
  /** A mark of the caller's in place of the intent's (task 290). */
  readonly children?: ReactNode;
}) {
  const Icon = ICONS[intent];
  return (
    <span className={`${styles.circle} ${styles[intent]}`} aria-hidden="true">
      {children ?? <Icon />}
    </span>
  );
}
