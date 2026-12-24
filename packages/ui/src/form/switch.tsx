import type { ReactNode } from 'react';
import styles from './switch.module.css';

/**
 * §11.5's Switch, built at its first consumer (task 290): S-07's *Show only what's left*. **It applies at once** — the
 * Components sheet's own rule: *"anything needing confirmation is a checkbox with a save action"* — so it reports what it
 * now is and holds nothing.
 *
 * **A real checkbox that says it is a switch**, painted as a track and a thumb: Space turns it, its words are its press,
 * and a screen reader announces on and off rather than ticked. The thumb moves as well as the colour, so the state never
 * rests on colour alone (UX-101).
 *
 * No directive: it keeps no state. States (§8.1, the applicable subset): off · on · focus · disabled.
 */
export interface SwitchProps {
  /** What it turns on, in the caller's words. */
  readonly label: ReactNode;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  readonly disabled?: boolean;
}

export function Switch({ label, checked, onCheckedChange, disabled }: SwitchProps) {
  return (
    <label className={styles.switch}>
      <input
        type="checkbox"
        role="switch"
        className={styles.track}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onCheckedChange(event.currentTarget.checked)}
      />
      <span>{label}</span>
    </label>
  );
}
