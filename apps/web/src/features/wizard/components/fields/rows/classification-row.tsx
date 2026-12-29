'use client';

import type { DisclosureAxis, DisclosureField as DisclosureFieldShape } from '@easyesg/contracts';
import { FieldColumns, Fieldset } from '@easyesg/ui';
import type { ReactNode } from 'react';
import { memberOf } from '../../../tools/list-row';
import type { RowName } from '../../../tools/row-name';
import { rowsOf } from '../../../tools/side-by-side';
import type { StepClassificationEntry } from '../../../tools/step-layout';
import { MemberPicker } from '../controls/member-picker';
import styles from '../styles/step.module.css';

/**
 * One row of a classification: the member it reports, and every element reported for it (task 36.5).
 *
 * The api serves a row per member the report already names, and an unnamed one where it names none; the reporter picks a
 * pollutant here and **nothing is written until a value follows**, since an empty row in the store would be met on every
 * later visit. The choice is the list's to hold (`tools/list-rows-state.ts`), which offers no other row that member and
 * can take the row away (task 313).
 */
export function ClassificationRow({
  entry,
  domain,
  axisName,
  name,
  taken,
  pairs,
  readOnly,
  onChoose,
  foot,
  renderField,
}: {
  readonly entry: StepClassificationEntry;
  readonly domain: DisclosureAxis | undefined;
  /** What the row's axis is called, which is the picker's label. */
  readonly axisName: string;
  readonly name: RowName;
  readonly taken: ReadonlySet<string>;
  /** Which of the row's figures stand side by side (`tools/side-by-side.ts`), from the row before anything was hidden. */
  readonly pairs: ReadonlyMap<string, number>;
  readonly readOnly: boolean;
  readonly onChoose: (member: string) => void;
  readonly foot: ReactNode;
  readonly renderField: (field: DisclosureFieldShape) => ReactNode;
}) {
  const member = memberOf(entry);

  return (
    <Fieldset
      // **The legend is marked too, not just the listbox** (WCAG 2.2 SC 3.1.2): once a member is
      // chosen its name IS the group's accessible name, so an English waste entry would otherwise
      // be announced as Romanian by the document's own `lang`. `Fieldset.legend` is a `ReactNode`,
      // which is what makes this one span rather than a prop on the component.
      legend={name.lang === null ? name.text : <span lang={name.lang}>{name.text}</span>}
      readOnly={readOnly}
      className={styles.group}
    >
      {/* The picker only where the row has no member yet: once a value is stored under one, moving
          it would leave the old key's answers behind under a pollutant nobody reports. Changing an
          unanswered row costs nothing, which is why the choice stays open until then. */}
      {!readOnly && entry.dimensionKey === '' && domain !== undefined ? (
        <MemberPicker
          members={domain.members}
          chosen={member}
          taken={taken}
          onChoose={onChoose}
          // WCAG 2.2 SC 3.1.2: the api answers which language the names are in, so the listbox is
          // marked rather than left for a screen reader to pronounce as Romanian (task 36.8).
          memberLang={domain.memberLanguage}
          // The axis's name is the one word the picker cannot read for itself: it is the domain's own
          // where EFRAG publishes one, and the legend above says the same name (task 158).
          label={axisName}
        />
      ) : null}
      {/*
       * **The cells appear once the row is named, and that is a correctness rule before it is a
       * design one.** §7.3 keys a value by `(element, dimension, ordinal)`, and the step read
       * collects a classification's rows from the members a report *holds* — so an amount written
       * while `dimensionKey` is `''` would be stored under the undimensioned key and never read
       * back: a live row under a key nothing looks at, which is exactly the defect the typed facade
       * exists to prevent one layer down.
       *
       * It also matches the order EFRAG's own sheet asks in — `Row ID │ Pollutant │ air │ water │
       * soil`, filled left to right — so the reporter is never asked *how much* before *of what*.
       *
       * **The member reaches each cell through its own key**, so a row the reporter has just named
       * writes to that member rather than to the row the server served unassigned.
       */}
      {member === ''
        ? null
        : rowsOf({ fields: entry.fields, pairs }).map((row) => {
            const cells = row.map((field) => renderField({ ...field, dimensionKey: member }));
            // A quantity's volume beside its mass (task 290); alone — hidden half, or no pair at all — it is a row.
            return row.length === 1 ? cells : <FieldColumns key={row[0]?.elementKey}>{cells}</FieldColumns>;
          })}
      {foot}
    </Fieldset>
  );
}
