import type { PersonalDataCategory } from '@easyesg/contracts';
import { Checkbox, Fieldset } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { withCategory } from '../../tools/data-request-fields';
import { DATA_REQUESTS_MESSAGES } from './support-requests-messages';

/**
 * One set of personal-data categories, as a checklist (task 196) — what a request was carried out on, or what an erasure
 * kept. **No box for anything else**: the set is closed, so no person's data can be typed into a record kept six years.
 *
 * **`id` lands on the first box**, so the form summary's link to this set has an element to reach and to focus, as
 * A-08's console roles do.
 *
 * In `shared/` beside the dialogue that draws it, which both of A-22's views open.
 */
export function PersonalDataChoice({
  id,
  legend,
  help,
  offered,
  value,
  onChange,
  error,
}: {
  /** The anchor the form summary links to, given to the first box. */
  readonly id: string;
  readonly legend: string;
  readonly help?: string;
  readonly offered: readonly PersonalDataCategory[];
  readonly value: readonly PersonalDataCategory[];
  readonly onChange: (next: readonly PersonalDataCategory[]) => void;
  readonly error?: string;
}) {
  const t = useTranslations(`${DATA_REQUESTS_MESSAGES}.categories`);
  return (
    <Fieldset legend={legend}>
      {help === undefined ? null : <p className="t-caption text-[var(--text-muted)]">{help}</p>}
      {offered.map((category, index) => (
        <Checkbox
          key={category}
          id={index === 0 ? id : undefined}
          value={category}
          checked={value.includes(category)}
          label={t(category)}
          onChange={(event) => onChange(withCategory({ chosen: value, category, ticked: event.currentTarget.checked }))}
        />
      ))}
      {error === undefined ? null : (
        <p role="alert" className="t-caption text-[var(--state-error)]">
          {error}
        </p>
      )}
    </Fieldset>
  );
}
