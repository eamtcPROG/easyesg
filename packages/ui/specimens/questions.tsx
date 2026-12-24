import { useId, useState } from 'react';
import {
  Button,
  BUTTON_VARIANT,
  COLUMNS_OF,
  DisclosureField,
  FIELD_TONE,
  FieldColumns,
  Fieldset,
  Switch,
  TextField,
  UnitLabel,
  WIZARD_STEP_STATE,
  WizardModuleGroup,
  WizardModuleItem,
} from '../src/index';
import { Specimen } from './specimen';

const MODULES = [
  { key: 'C1', name: 'C1 — Strategy and business model', state: WIZARD_STEP_STATE.COMPLETE, status: 'Complete' },
  { key: 'C2', name: 'C2 — Practices and policies', state: WIZARD_STEP_STATE.IN_PROGRESS, status: 'In progress · 1 outstanding' },
  { key: 'C3', name: 'C3 — Reduction targets', state: WIZARD_STEP_STATE.NOT_STARTED, status: 'Not started' },
] as const;

function LeftOnly({ label, initial, disabled }: { label: string; initial: boolean; disabled?: boolean }) {
  const [checked, setChecked] = useState(initial);
  return <Switch label={label} checked={checked} onCheckedChange={setChecked} disabled={disabled} />;
}

function Question({ name, help, answer, flagged }: { name: string; help?: string; answer: string; flagged?: boolean }) {
  const id = useId();
  const unanswered = answer === '' && !flagged;
  return (
    <DisclosureField
      label={name}
      labelId={`${id}-label`}
      help={help ?? null}
      helpId={`${id}-help`}
      marker={flagged ? 'Inconsistent' : unanswered ? 'Not answered' : undefined}
      markerTone={flagged ? FIELD_TONE.WARNING : FIELD_TONE.UNANSWERED}
      unit={<UnitLabel>MWh</UnitLabel>}
      priorPeriod={
        <>
          Prior period: <strong>120</strong>
        </>
      }
      carryForward={unanswered ? <Button variant={BUTTON_VARIANT.SUBTLE}>Use last year’s answer</Button> : undefined}
      message={flagged ? 'This figure is far from last year’s. A reader will question it. Check it, and explain it.' : undefined}
      messageTone={FIELD_TONE.WARNING}
      notAvailable={<Button variant={BUTTON_VARIANT.SUBTLE}>Mark as not available</Button>}
    >
      <TextField
        label={name}
        labelHidden
        inputMode="decimal"
        defaultValue={answer}
        aria-describedby={help === undefined ? undefined : `${id}-help`}
      />
    </DisclosureField>
  );
}

/** One of an address's parts: text, so no unit, and no foot of its own — the card around the five has one (task 292). */
function AddressPart({ name, help, answer, incomplete }: { name: string; help?: string; answer: string; incomplete?: boolean }) {
  const id = useId();
  return (
    <DisclosureField
      label={name}
      labelId={`${id}-label`}
      help={help ?? null}
      helpId={`${id}-help`}
      marker={incomplete ? 'Incomplete' : undefined}
      markerTone={FIELD_TONE.WARNING}
      message={incomplete ? 'The postal code is missing. Add it.' : undefined}
      messageTone={FIELD_TONE.WARNING}
      notAvailable={null}
    >
      <TextField
        label={name}
        labelHidden
        defaultValue={answer}
        aria-describedby={help === undefined ? undefined : `${id}-help`}
      />
    </DisclosureField>
  );
}

/** The report's step as the design review drew it (task 290): the switch, a question's foot at rest, unanswered and
    flagged, a figure's parts side by side, and a group of steps folded to its heading line and open. */
export function QuestionSpecimens() {
  const steps = MODULES.map(({ key, name, state, status }) => (
    <WizardModuleItem key={key} href={`#${key}`} label={name} state={state} status={status} />
  ));
  const segments = MODULES.map(({ key, state }) => ({ key, state }));
  return (
    <>
      <Specimen name="Switch">
        <LeftOnly label="Show only what’s left" initial={false} />
        <LeftOnly label="Show only what’s left, turned on" initial />
        <LeftOnly label="Show only what’s left, not to be changed here" initial={false} disabled />
      </Specimen>
      <Specimen name="A question and its foot">
        <Question name="Total energy consumption" help="All the energy used in the period." answer="900" />
        <Question name="Energy bought as heat" help="From a district network." answer="" />
        <Question name="Energy bought as steam" help="From a supplier." answer="9000" flagged />
      </Specimen>
      <Specimen name="A figure’s parts side by side">
        <Fieldset legend="Energy consumption from electricity">
          <FieldColumns>
            <Question name="Renewable energy" answer="120" />
            <Question name="Non-renewable energy" answer="" />
            <Question name="Total renewable and non-renewable energy" answer="120" />
          </FieldColumns>
        </Fieldset>
      </Specimen>
      <Specimen name="An address’s parts, the street on a line of its own">
        <Fieldset legend="Site 1 — Strada Independenței 12">
          <FieldColumns of={COLUMNS_OF.ADDRESS}>
            <AddressPart name="Address of site" help="Name, street, house number, building number" answer="Strada Independenței 12" />
            <AddressPart name="Postal code of site" answer="" incomplete />
            <AddressPart name="City of site" answer="Bălți" />
            <AddressPart name="Country of site" answer="Republic of Moldova" />
            <AddressPart name="GPS location of site" answer="47.7612, 27.9289" />
          </FieldColumns>
        </Fieldset>
      </Specimen>
      <Specimen name="A group of steps that folds">
        <WizardModuleGroup name="Comprehensive module, folded" count="1 of 3 done" segments={segments} folded>
          {steps}
        </WizardModuleGroup>
        <WizardModuleGroup name="Comprehensive module, open" count="1 of 3 done" segments={segments} folded={false}>
          {steps}
        </WizardModuleGroup>
      </Specimen>
    </>
  );
}
