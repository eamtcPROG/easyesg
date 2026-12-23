'use client';

import { useId } from 'react';
import styles from './segmented-control.module.css';

/**
 * Segmented control — §11.5's Form controls row, added by task 265: a pressed choice of one view among a few, drawn by
 * hand until then by S-08's filters, the notification panel's two views, A-22's status and A-23's language. **Not the
 * anatomy of the console's `FilterBar`**, whose fields submit: a segment takes effect the moment it is chosen.
 *
 * **Drawn as the Components sheet's *Segmented control* specimen**, the project owner's choice over the two looks the
 * screens' artboards drew (11 Dec 2026): one strip on the page ground, the chosen segment raised on the card's surface.
 * **Its edge is the field's resting boundary**, where the sheet draws only a shadow: the chosen segment is the one thing
 * a reader must perceive to read the control, and a white segment barely differs from the sunken track — the edge is
 * what clears UX-101's 3:1 for it, which `tokens.spec.ts` measures.
 *
 * **Real `<input type="radio">`s under one name inside a `radiogroup`** — the Radio group's method, the owner's choice
 * the same day. One tab stop for the strip, the arrow keys moving the choice, and every screen reader's *"2 of 3,
 * selected"* are the platform's; the radio is transparent over its segment, so nothing about its behaviour is redrawn.
 *
 * **Controlled only, and always one chosen**: a view is always some view, so `value` is required and there is no way
 * back to nothing — the caller holds it, in the address or in a section's state. A value is anything a vocabulary or
 * `null` gives, which is how A-22's *every status* sits beside the statuses without a sentinel string.
 *
 * **The label is a string** because its width is reserved at the chosen weight (`data-label`, read by the stylesheet),
 * so choosing a segment never moves its neighbours.
 *
 * States (§8.1, the applicable subset): **rest · hover · focus · chosen**. The rest do not apply, each for its reason:
 * the choices are the caller's, held before it draws, so there is nothing to load and no empty strip; choosing a view
 * cannot be refused, so there is no error; and choosing what to see is not an edit, so a reader who may not write
 * chooses too, and no choice is offered that cannot be made — there is no read-only or disabled segment.
 *
 * `'use client'`: each segment carries a handler of its own. Like every control here it renders text and owns none.
 */
export interface SegmentedOption<T extends string | null> {
  readonly value: T;
  /** One short line, localized by the caller — the segment's words and its radio's name. */
  readonly label: string;
  /** How many the segment holds, said quietly after its word and read with it — already formatted (task 295). */
  readonly count?: string;
}

export interface SegmentedControlProps<T extends string | null> {
  /** What the choice is about, for assistive technology — the strip's own words say the rest. */
  readonly label: string;
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onValueChange: (value: T) => void;
}

export function SegmentedControl<T extends string | null>({
  label,
  options,
  value,
  onValueChange,
}: SegmentedControlProps<T>) {
  // The radios' shared name, so two strips on one screen are two groups.
  const name = useId();

  return (
    <div role="radiogroup" aria-label={label} className={styles.track}>
      {options.map((option) => (
        // The segment is the label, so the whole segment is the hit target (NFR-75).
        <label key={String(option.value)} className={styles.segment}>
          <input
            type="radio"
            className={styles.radio}
            name={name}
            checked={option.value === value}
            onChange={() => onValueChange(option.value)}
          />
          <span className={styles.words} data-label={option.label}>
            {option.label}
          </span>
          {/* The space is for the name read aloud; between two flex items it draws nothing. */}
          {option.count === undefined ? null : <> <span className={styles.count}>{option.count}</span></>}
        </label>
      ))}
    </div>
  );
}
