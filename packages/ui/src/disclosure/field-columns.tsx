import type { ReactNode } from 'react';
import { COLUMNS_OF, type ColumnsOf } from './field-columns-vocabulary';
import styles from './field-columns.module.css';

/**
 * A figure's parts side by side (task 290) — an energy group's renewable, non-renewable and total, a kind of waste's
 * volume beside its mass, a baseline beside its target. `DisclosureField`s, each still a question of its own with its
 * own name, unit and foot.
 *
 * **The attribute is what the field's stylesheet reads** to drop its card and set its head over its control, as it reads
 * the `fieldset` around a group's rows: a prop for it would be one more boolean every caller had to remember.
 *
 * **As many to a row as have room**, by the width of the container and not of the window: a card stands in a column whose
 * width depends on whether the check's panel is beside it. The help the parts share is the caller's to draw once, above;
 * parts that each have their own keep it, and then every part of one row does, or the controls would not stand level.
 *
 * **An address is the second thing set out this way** (task 292; `field-columns-vocabulary.ts`): its street takes a line
 * of its own and its town, postal code and country stand beneath it.
 */
export function FieldColumns({
  of = COLUMNS_OF.FIGURE,
  children,
}: {
  readonly of?: ColumnsOf;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.columns} data-field-columns={of}>
      {children}
    </div>
  );
}
