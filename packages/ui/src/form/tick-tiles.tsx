'use client';

import { useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { CheckboxMark } from './checkbox-mark';
import type { RadioGroupNaming } from './radio-group';
import styles from './tick-tiles.module.css';

/**
 * Tick-box tiles — §11.5's Form controls entry (task 286): any number of answers from a short closed list, where S-07
 * would otherwise stack ten boxes down the page.
 *
 * **Real checkboxes in a `group`**, so Tab reaches each and Space ticks it, and the whole tile is the target. A group
 * takes no `aria-invalid`, so an error marks the boxes, which do.
 *
 * **The answers are reported in the list's order, not the order they were ticked**: the same answers are the same
 * value, whichever way a reader arrived at them, and nothing after this sees a change where there was none.
 *
 * **Unticking them all puts focus on the first tile**, because the control that did it is gone the moment it has.
 *
 * The list is short and closed. A long one, or one a reader may add to, is the Multi-select's.
 *
 * States (§8.1, the applicable subset): rest · hover · focus · ticked · disabled · invalid. A read-only screen draws
 * the answers as text, which is the caller's (UX-13).
 *
 * No text: the names, the count and the control's words arrive localized.
 */
export interface TickTileOption {
  readonly value: string;
  /** The tile's words and the checkbox's name. */
  readonly label: ReactNode;
}

export type TickTilesProps = RadioGroupNaming & {
  readonly options: readonly TickTileOption[];
  /** The ticked answers. */
  readonly value: readonly string[];
  readonly onValueChange: (value: readonly string[]) => void;
  /** How many are ticked, in words — *2 of 10 chosen*. Drawn only while something is. */
  readonly summary: ReactNode;
  /** The control that unticks them all — *Clear all*. Drawn only while something is ticked. */
  readonly clearLabel: string;
  /** Three-part, localized, from the caller. Renders the invalid state when present. */
  readonly error?: ReactNode;
  /** Stable id of the group; also the anchor a FormErrorSummary link targets. Auto-generated if omitted. */
  readonly id?: string;
  readonly disabled?: boolean;
  /** Further ids the group is described by — the disclosure field's help and message (task 241). */
  readonly describedBy?: string;
};

export function TickTiles({
  label,
  labelHidden = false,
  labelledBy,
  options,
  value,
  onValueChange,
  summary,
  clearLabel,
  error,
  id,
  disabled,
  describedBy,
}: TickTilesProps) {
  const autoId = useId();
  const groupId = id ?? autoId;
  const labelId = `${groupId}-label`;
  const errorId = `${groupId}-error`;
  const first = useRef<HTMLInputElement>(null);
  const ticked = new Set(value);

  const toggle = (chosen: string) =>
    onValueChange(
      options.flatMap((option) => (ticked.has(option.value) !== (option.value === chosen) ? [option.value] : [])),
    );

  return (
    <div className={styles.field}>
      {labelledBy === undefined ? (
        <span id={labelId} className={labelHidden ? styles.visuallyHidden : styles.label}>
          {label}
        </span>
      ) : null}
      <div
        id={groupId}
        role="group"
        className={styles.tiles}
        aria-labelledby={labelledBy ?? labelId}
        aria-describedby={[error ? errorId : null, describedBy ?? null].filter(Boolean).join(' ') || undefined}
      >
        {options.map((option, index) => (
          <label key={option.value} className={styles.tile}>
            <CheckboxMark
              ref={index === 0 ? first : undefined}
              value={option.value}
              checked={ticked.has(option.value)}
              onChange={() => toggle(option.value)}
              disabled={disabled}
              aria-invalid={error ? true : undefined}
            />
            <span className={styles.words}>{option.label}</span>
          </label>
        ))}
      </div>
      <div className={styles.foot}>
        {/* Always there and filled only while something is ticked, so the count is announced as it changes. */}
        <span role="status" className={styles.summary}>
          {ticked.size > 0 ? summary : null}
        </span>
        {ticked.size > 0 && disabled !== true ? (
          <button
            type="button"
            className={styles.clear}
            onClick={() => {
              first.current?.focus();
              onValueChange([]);
            }}
          >
            {clearLabel}
          </button>
        ) : null}
      </div>
      {error ? (
        <span id={errorId} className={styles.error}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
