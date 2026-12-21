import { useState } from 'react';
import {
  ACCOUNT_MENU_ICON,
  ACCOUNT_MENU_ROW,
  AccountMenu,
  Button,
  BUTTON_VARIANT,
  Callout,
  CALLOUT_INTENT,
  ConsequenceDialogue,
  RecordAside,
  RecordAsideSection,
  RecordCard,
  RecordFieldHelp,
  RecordFields,
  RecordSection,
  STATUS_MEANING,
  StatusChip,
  TextField,
  VersionPinIndicator,
  VersionPins,
} from '../src/index';
import { Specimen } from './specimen';

function Dialogue() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <p>
        <Button variant={BUTTON_VARIANT.DESTRUCTIVE_OUTLINED} onClick={() => setOpen(true)}>
          Lock the period
        </Button>
      </p>
      <ConsequenceDialogue
        open={open}
        title="Lock the 2026 period?"
        object="Fabrica de pâine Lina SRL"
        detail="2026 period · January 1 – December 31, 2026"
        consequence="Nobody can change the period once it is locked."
        retained="The report and its exports stay readable."
        undo="An administrator can reopen it, with a reason that stays on the record."
        confirmLabel="Lock it"
        cancelLabel="Cancel"
        onConfirm={() => setOpen(false)}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

function Menu() {
  const [chosen, setChosen] = useState('auto');
  return (
    <div className="band">
      <AccountMenu
        label="Your account"
        email="ana.rusu@lina.example"
        displayName="Ana Rusu"
        monogram="AR"
        sections={[
          {
            key: 'account',
            rows: [
              {
                kind: ACCOUNT_MENU_ROW.ITEM,
                key: 'profile',
                icon: ACCOUNT_MENU_ICON.PROFILE,
                label: 'Profile',
                render: (content) => <a href="#profile">{content}</a>,
              },
              {
                kind: ACCOUNT_MENU_ROW.CHOICE,
                key: 'appearance',
                icon: ACCOUNT_MENU_ICON.APPEARANCE,
                label: 'Appearance',
                chosen,
                onChoose: setChosen,
                options: [
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                  { value: 'auto', label: 'Automatic' },
                ],
              },
            ],
          },
        ]}
      />
    </div>
  );
}

/** The record card with its side column, being edited and read-only; the dialogue; and the account menu (task 288). */
export function RecordSpecimens() {
  return (
    <>
      <Specimen name="Record card">
        <RecordCard
          title="2026 period"
          state={<StatusChip meaning={STATUS_MEANING.DONE}>Open</StatusChip>}
          summary="The period’s dates, and the day its report is due."
          answer={
            <Callout intent={CALLOUT_INTENT.ERROR} title="The period was not saved" action={null}>
              Nothing changed. Try again.
            </Callout>
          }
          actions={<Button>Save</Button>}
          aside={
            <RecordAside>
              <RecordAsideSection id="versions" heading="Versions" note="Fixed when the period opened.">
                <VersionPins>
                  <VersionPinIndicator label="Taxonomy" version="2026-05-01" />
                  <VersionPinIndicator label="Template" version="1.3.0" />
                </VersionPins>
              </RecordAsideSection>
              <RecordAsideSection
                id="locking"
                heading="Locking"
                action={<Button variant={BUTTON_VARIANT.DESTRUCTIVE_OUTLINED}>Lock…</Button>}
              >
                Once locked, nobody can change the period.
              </RecordAsideSection>
            </RecordAside>
          }
        >
          <RecordSection id="dates" heading="Dates">
            <RecordFields>
              <TextField id="starts" label="First day" defaultValue="2026-01-01" />
              <TextField id="ends" label="Last day" defaultValue="2026-12-31" help="The last day inside the period." />
              <TextField id="due" label="Due" defaultValue="2027-04-30" aria-describedby="due-help" />
              <RecordFieldHelp id="due-help">When the report must be complete.</RecordFieldHelp>
            </RecordFields>
          </RecordSection>
        </RecordCard>
      </Specimen>
      <Specimen name="Record card, read-only">
        <RecordCard
          title="2025 period"
          state={<StatusChip meaning={STATUS_MEANING.INACTIVE}>Locked</StatusChip>}
          notice={
            <Callout
              intent={CALLOUT_INTENT.INFO}
              title="Period locked"
              action={<Button variant={BUTTON_VARIANT.SECONDARY}>Reopen the period</Button>}
            >
              Reopen it with a stated reason to make a correction.
            </Callout>
          }
        >
          <p>January 1 – December 31, 2025</p>
        </RecordCard>
      </Specimen>
      <Specimen name="Consequence dialogue">
        <Dialogue />
      </Specimen>
      <Specimen name="Account menu">
        <Menu />
      </Specimen>
    </>
  );
}
