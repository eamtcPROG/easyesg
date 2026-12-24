'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { dateRange } from '@/lib/date-range';
import { FIGURE_UNIT } from '../../tools/figure-unit';
import { LINE_DISPLAY, type LineDisplay } from '../../tools/line-display';
import { LINE_ENTRY } from '../../tools/line-entry';
import type { LineView } from '../../tools/lines';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import styles from '../styles/line-card.module.css';
import { LineInvoice } from './line-invoice';
import type { LineEntryActions } from './use-line-entry';
import type { Measure } from './use-measure';

/** What stands where there is no figure — a mark, not a word. */
const NO_VALUE = '—';

/**
 * A line's four figures — what the invoice says, converted, emissions, over which period — **in the same columns on
 * every card** (task 291), so a column reads down the page as the table's did: each card is laid out to the same width
 * by the same rule, whatever its parts hold.
 */
export function LineCells({
  line,
  months,
  readOnly,
  edit,
  display,
  measure,
  derivation,
}: {
  readonly line: LineView;
  readonly months: readonly string[] | null;
  readonly readOnly: boolean;
  readonly edit: LineEntryActions;
  /** What the line comes to, or why it comes to nothing (`line-display.ts`). */
  readonly display: LineDisplay;
  readonly measure: Measure;
  readonly derivation: { readonly open: boolean; readonly openHref: string; readonly closeHref: string };
}) {
  const t = useTranslations(CALCULATOR_MESSAGES);
  const format = useFormatter();
  const computed = display.kind === LINE_DISPLAY.COMPUTED ? display : null;
  const converted =
    computed === null
      ? display.kind === LINE_DISPLAY.WAITING
        ? t('line.waiting')
        : display.kind === LINE_DISPLAY.UNCOVERED
          ? t('line.uncovered')
          : NO_VALUE
      : measure.rounded({ value: computed.megawattHours, unit: FIGURE_UNIT.ENERGY });
  const period =
    months === null
      ? t('line.wholePeriod')
      : edit.entry === LINE_ENTRY.MONTHS
        ? t('line.periodMonthly', {
            entered: (line.monthlyQuantities ?? []).filter((month) => month !== null).length,
            total: months.length,
          })
        : dateRange({
            format,
            from: new Date(`${months[0]}-01T00:00:00Z`),
            to: new Date(`${months[months.length - 1]}-01T00:00:00Z`),
            as: 'calendarMonth',
          });

  return (
    <dl className={styles.cells}>
      <div className={styles.cell}>
        <dt className={styles.cellLabel}>{t('columns.invoice')}</dt>
        <dd className={styles.cellValue}>
          <LineInvoice line={line} readOnly={readOnly} edit={edit} measure={measure} />
        </dd>
      </div>
      <div className={styles.cell}>
        <dt className={styles.cellLabel}>{t('columns.converted')}</dt>
        <dd className={styles.cellValue}>
          <p>{converted}</p>
        </dd>
      </div>
      <div className={styles.cell}>
        <dt className={styles.cellLabel}>{t('columns.emissions')}</dt>
        <dd className={styles.cellValue}>
          {computed === null ? (
            <p>{NO_VALUE}</p>
          ) : (
            <div className={styles.emissions}>
              <p className={styles.tonnes}>{measure.rounded({ value: computed.tonnesCo2e, unit: FIGURE_UNIT.TONNES })}</p>
              <Link
                className={styles.how}
                href={derivation.open ? derivation.closeHref : derivation.openHref}
                scroll={false}
                aria-expanded={derivation.open}
              >
                {derivation.open ? t('line.closeHow') : t('line.how')}
              </Link>
            </div>
          )}
          {computed === null || line.overrideTonnes === null ? null : (
            <p className={styles.cellNote}>{t('override.yoursMarker')}</p>
          )}
        </dd>
      </div>
      <div className={styles.cell}>
        <dt className={styles.cellLabel}>{t('columns.period')}</dt>
        <dd className={styles.cellValue}>
          <p>{period}</p>
        </dd>
      </div>
    </dl>
  );
}
