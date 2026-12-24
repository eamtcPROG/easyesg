'use client';

import { Button, BUTTON_VARIANT, SegmentedControl } from '@easyesg/ui';
import { SquarePen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { LINE_ENTRY, type LineEntry } from '../../tools/line-entry';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import styles from '../styles/line-card.module.css';

/**
 * How a line is entered and whose tonnes it reports, in one bar over its cells (task 291): *One figure · By month*,
 * where the period offers months, and *Replace with my own figure*, where there is a computed one to replace.
 *
 * **Choosing how to enter writes nothing** (`tools/line-edits.ts`), so the two views are a segmented control rather than
 * two buttons: a reader may look at the total and go back to the months. **The button stays while its form is open** and
 * says so, rather than leaving with the reader's focus on it.
 */
export function LineBar({
  name,
  entry,
  offersMonths,
  onEntry,
  replacing,
  onReplace,
}: {
  readonly name: string;
  readonly entry: LineEntry;
  readonly offersMonths: boolean;
  readonly onEntry: (entry: LineEntry) => void;
  /** Whether the form for the reporter's own tonnes is open. */
  readonly replacing: boolean;
  /** Opens and closes it, or `null` where there is no computed figure or a substitute already stands. */
  readonly onReplace: (() => void) | null;
}) {
  const t = useTranslations(CALCULATOR_MESSAGES);
  if (!offersMonths && onReplace === null) return null;
  return (
    <div className={styles.bar}>
      {offersMonths ? (
        <div className={styles.entry}>
          {/* The group carries the same words with the line's name; these are for the eye. */}
          <span className={styles.entryCaption} aria-hidden="true">
            {t('line.entry.caption')}
          </span>
          <SegmentedControl
            label={t('line.entry.label', { name })}
            options={[
              { value: LINE_ENTRY.FIGURE, label: t('line.entry.figure') },
              { value: LINE_ENTRY.MONTHS, label: t('line.entry.months') },
            ]}
            value={entry}
            onValueChange={onEntry}
          />
        </div>
      ) : null}
      {onReplace === null ? null : (
        <Button variant={BUTTON_VARIANT.SUBTLE} className={styles.barAction} aria-expanded={replacing} onClick={onReplace}>
          <SquarePen aria-hidden="true" />
          {t('override.replace')}
        </Button>
      )}
    </div>
  );
}
