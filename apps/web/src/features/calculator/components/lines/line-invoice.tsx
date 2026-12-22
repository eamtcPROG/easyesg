'use client';

import { useTranslations } from 'next-intl';
import { shownQuantity } from '../../tools/line-edits';
import { LINE_ENTRY } from '../../tools/line-entry';
import type { LineView } from '../../tools/lines';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import styles from '../styles/line-card.module.css';
import { LineFigure } from './line-figure';
import { LineUnit } from './line-unit';
import type { LineEntryActions } from './use-line-entry';
import type { Measure } from './use-measure';

/**
 * What the invoice says: the figure and its unit to type into, or the twelve months' total where they are entered below,
 * or the figure as text where nothing may be written (UX-40, UX-41).
 *
 * **A line entered by month and shown as one figure says its months are kept** (`design_spec.md` S-09, amended 22 Dec
 * 2026), beside the field that would replace them.
 */
export function LineInvoice({
  line,
  readOnly,
  edit,
  measure,
}: {
  readonly line: LineView;
  readonly readOnly: boolean;
  readonly edit: LineEntryActions;
  readonly measure: Measure;
}) {
  const t = useTranslations(`${CALCULATOR_MESSAGES}.line`);
  const quantity = shownQuantity(line);
  if (readOnly) return <p>{measure.exact({ value: quantity, unit: line.unitCode })}</p>;
  if (edit.entry === LINE_ENTRY.MONTHS) {
    return (
      <div className={styles.monthlyFigure}>
        {/* What is held by month is what the twelve fields add up to; a figure held for the period is not theirs. */}
        <p>{measure.exact({ value: line.monthlyQuantities === null ? null : quantity, unit: edit.unit })}</p>
        {edit.units.length < 2 ? null : <LineUnit units={edit.units} unit={edit.unit} onUnit={edit.onUnit} />}
      </div>
    );
  }
  return (
    <>
      <LineFigure
        label={t('quantity')}
        quantity={quantity}
        units={edit.units}
        unit={edit.unit}
        onQuantity={edit.onQuantity}
        onUnit={edit.onUnit}
      />
      {line.monthlyQuantities === null ? null : <p className={styles.cellNote}>{t('monthsKept')}</p>}
    </>
  );
}
