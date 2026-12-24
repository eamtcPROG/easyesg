import { Search } from 'lucide-react';
import styles from './search-field.module.css';
import { TextField, type TextFieldProps } from './text-field';

/**
 * Search — §11.5's Form controls entry (task 286): a one-line field whose glyph is its submit.
 *
 * **The glyph is a button, not a decoration.** Every board of the design review draws the magnifier at the field's end
 * and no button beside it, and a list's search is submitted, never applied per keystroke — each one is an address
 * (UX-4). So pressing the glyph or Enter searches, and the row needs no third control.
 *
 * It stands in the caller's own form: what a search does with its words is the screen's. `type="search"` brings the
 * browser's own way to clear the field, and its keyboard's *search* key.
 *
 * States (§8.1): `TextField`'s, whose anatomy this is. No text: the label and the glyph's name are the caller's.
 */
export interface SearchFieldProps extends Omit<TextFieldProps, 'type' | 'trailing' | 'enterKeyHint'> {
  /** What the glyph is called — *Search*. Localized by the caller. */
  readonly submitLabel: string;
}

export function SearchField({ submitLabel, ...field }: SearchFieldProps) {
  return (
    <TextField
      {...field}
      type="search"
      enterKeyHint="search"
      trailing={
        <button type="submit" className={styles.submit} aria-label={submitLabel}>
          <Search aria-hidden="true" className={styles.glyph} />
        </button>
      }
    />
  );
}
