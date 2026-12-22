import { useState } from 'react';
import {
  CHOICE_ICON,
  ChoiceCards,
  PhoneField,
  phoneCountries,
  READ_ONLY_KIND,
  RadioGroup,
  ReadOnlyValue,
  SearchField,
  TickTiles,
  type ChoiceCardOption,
} from '../src/index';
import { Specimen } from './specimen';

const COUNTRIES = phoneCountries('en');

const FORMATS: readonly ChoiceCardOption[] = [
  {
    value: 'pdf',
    icon: CHOICE_ICON.DOCUMENT,
    title: 'PDF',
    purpose: 'To read, print and send on.',
    description: 'The whole report, with your notes beneath the answers they belong to.',
  },
  {
    value: 'xlsx',
    icon: CHOICE_ICON.SPREADSHEET,
    title: 'Excel',
    purpose: 'To file, or to hand to a bank.',
    description: 'The official EFRAG workbook, filled in.',
  },
];

const TOPICS = ['Climate', 'Pollution', 'Water', 'Biodiversity', 'Resources and waste', 'Own workforce', 'Consumers'].map(
  (label) => ({ value: label, label }),
);

function Phone({ id, initial, error, disabled }: { id: string; initial: string; error?: string; disabled?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <PhoneField
      id={id}
      label="Phone"
      countryLabel="Country code"
      countries={COUNTRIES}
      value={value}
      onValueChange={setValue}
      help="So support can call you back."
      error={error}
      disabled={disabled}
    />
  );
}

function Topics({ id, initial, error }: { id: string; initial: readonly string[]; error?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <TickTiles
      id={id}
      label="Topics your policies cover"
      options={TOPICS}
      value={value}
      onValueChange={setValue}
      summary={`${value.length} of ${TOPICS.length} chosen`}
      clearLabel="Clear all"
      error={error}
    />
  );
}

function Format({ id, initial, error }: { id: string; initial?: string; error?: string }) {
  const [value, setValue] = useState(initial);
  return <ChoiceCards id={id} label="Format" options={FORMATS} value={value} onValueChange={setValue} error={error} />;
}

const LANGUAGES = ['Română', 'English', 'Русский'].map((label) => ({ value: label, label }));

function Language({ id, initial, error, disabled }: { id: string; initial?: string; error?: string; disabled?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <RadioGroup
      joined
      id={id}
      label="Language of the file"
      help="Chosen apart from the language you read this screen in."
      options={LANGUAGES}
      value={value}
      onValueChange={setValue}
      error={error}
      disabled={disabled}
    />
  );
}

/** The new form parts at rest, filled, refused and disabled (task 286.5), the read-only value (286.6) and the joined radios (291). */
export function FormSpecimens() {
  return (
    <>
      <Specimen name="Search">
        <SearchField label="Search by name" submitLabel="Search" />
      </Specimen>
      <Specimen name="Phone">
        <Phone id="phone-rest" initial="" />
        <Phone id="phone-filled" initial="+40 721 123 456" />
        <Phone id="phone-invalid" initial="+373 69" error="This number is too short. Enter all eight digits." />
        <Phone id="phone-disabled" initial="+373 69 123 456" disabled />
      </Specimen>
      <Specimen name="Choice cards">
        <Format id="format" initial="pdf" />
        <Format id="format-invalid" error="No format is chosen, so nothing can be made. Choose one." />
      </Specimen>
      <Specimen name="Radio group, joined">
        <Language id="language" initial="English" />
        <Language id="language-invalid" error="No language is chosen, so nothing can be made. Choose one." />
        <Language id="language-disabled" initial="English" disabled />
      </Specimen>
      <Specimen name="Tick-box tiles">
        <Topics id="topics" initial={['Climate', 'Own workforce']} />
        <Topics id="topics-invalid" initial={[]} error="No topic is chosen. Choose at least one." />
      </Specimen>
      <Specimen name="Read-only value">
        <ReadOnlyValue kind={READ_ONLY_KIND.LOCKED} lockLabel="Locked: this report is filed" unit="MWh">
          900
        </ReadOnlyValue>
        <ReadOnlyValue kind={READ_ONLY_KIND.ELSEWHERE}>1003600012345</ReadOnlyValue>
        <ReadOnlyValue kind={READ_ONLY_KIND.NOT_ANSWERED} lockLabel="Locked: this report is filed">
          Not answered
        </ReadOnlyValue>
      </Specimen>
    </>
  );
}
