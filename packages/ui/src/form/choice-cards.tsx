'use client';

import { FileSpreadsheet, FileText } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';
import { CHOICE_ICON, type ChoiceIcon } from './choice-cards-vocabulary';
import styles from './choice-cards.module.css';
import type { RadioGroupNaming } from './radio-group';
import { RadioMark } from './radio-mark';

/**
 * Choice cards — §11.5's Form controls entry (task 286): a few things that need more than a name to choose between.
 *
 * **Not the Radio group with an icon.** The anatomy differs, which is UX-89's test: a glyph on a tile, a title, what
 * the thing is for and a sentence more, with the radio at the card's end — where the Radio group's option is its words
 * behind its radio. S-11's two formats are its one use (project owner, 21 Dec 2026); an answer that is words alone is
 * the Radio group's.
 *
 * **Real radios under one name**, for the Radio group's reasons, and the whole card is the target. **The title is the
 * radio's name and the rest its description**: a name of three sentences is what a screen reader would otherwise read
 * at every arrow key.
 *
 * States (§8.1, the applicable subset): rest · hover · focus · chosen · disabled · invalid. Controlled only: the
 * screen acts on the choice.
 *
 * No text: every word arrives localized.
 */
export interface ChoiceCardOption {
  readonly value: string;
  readonly icon: ChoiceIcon;
  /** The choice's name — *PDF*. */
  readonly title: ReactNode;
  /** What it is for, in a line — *For reading and sending on*. */
  readonly purpose: ReactNode;
  /** A sentence more. */
  readonly description: ReactNode;
  readonly disabled?: boolean;
}

export type ChoiceCardsProps = RadioGroupNaming & {
  readonly options: readonly ChoiceCardOption[];
  /** `undefined` is *nothing chosen yet*. */
  readonly value: string | undefined;
  readonly onValueChange: (value: string) => void;
  /** Three-part, localized, from the caller. Renders the invalid state when present. */
  readonly error?: ReactNode;
  /** Stable id of the group; also the anchor a FormErrorSummary link targets. Auto-generated if omitted. */
  readonly id?: string;
  readonly disabled?: boolean;
};

const ICONS: Record<ChoiceIcon, typeof FileText> = {
  [CHOICE_ICON.DOCUMENT]: FileText,
  [CHOICE_ICON.SPREADSHEET]: FileSpreadsheet,
};

export function ChoiceCards({
  label,
  labelHidden = false,
  labelledBy,
  options,
  value,
  onValueChange,
  error,
  id,
  disabled,
}: ChoiceCardsProps) {
  const autoId = useId();
  const groupId = id ?? autoId;
  const labelId = `${groupId}-label`;
  const errorId = `${groupId}-error`;

  return (
    <div className={styles.field}>
      {labelledBy === undefined ? (
        <span id={labelId} className={labelHidden ? styles.visuallyHidden : styles.label}>
          {label}
        </span>
      ) : null}
      <div
        id={groupId}
        role="radiogroup"
        className={styles.cards}
        aria-labelledby={labelledBy ?? labelId}
        aria-describedby={error ? errorId : undefined}
        aria-invalid={error ? true : undefined}
        aria-disabled={disabled ? true : undefined}
      >
        {options.map((option) => (
          <Card
            key={option.value}
            option={option}
            cardId={`${groupId}-${option.value}`}
            name={groupId}
            checked={option.value === value}
            disabled={disabled === true || option.disabled === true}
            onChoose={() => onValueChange(option.value)}
          />
        ))}
      </div>
      {error ? (
        <span id={errorId} className={styles.error}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

function Card({
  option,
  cardId,
  name,
  checked,
  disabled,
  onChoose,
}: {
  readonly option: ChoiceCardOption;
  readonly cardId: string;
  readonly name: string;
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly onChoose: () => void;
}) {
  const Icon = ICONS[option.icon];
  const titleId = `${cardId}-title`;
  const aboutId = `${cardId}-about`;

  return (
    <label className={styles.card} htmlFor={cardId}>
      <span className={styles.tile} aria-hidden="true">
        <Icon className={styles.icon} />
      </span>
      <span className={styles.words}>
        <span id={titleId} className={styles.title}>
          {option.title}
        </span>
        <span id={aboutId} className={styles.about}>
          <span className={styles.purpose}>{option.purpose}</span>{' '}
          <span className={styles.description}>{option.description}</span>
        </span>
      </span>
      <RadioMark
        id={cardId}
        name={name}
        value={option.value}
        checked={checked}
        disabled={disabled}
        onChange={onChoose}
        aria-labelledby={titleId}
        aria-describedby={aboutId}
      />
    </label>
  );
}
