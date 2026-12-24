import { Plus } from 'lucide-react';
import {
  Badge,
  BADGE_TONE,
  Banner,
  Button,
  BUTTON_VARIANT,
  Callout,
  CALLOUT_INTENT,
  STATUS_MEANING,
  StatusChip,
} from '../src/index';
import { Specimen } from './specimen';

/** The pills and the messages, one per meaning (task 286.4), the counts, and the subtle act in its two weights (291). */
export function MeaningSpecimens() {
  return (
    <>
      <Specimen name="Status chip">
        <p>
          <StatusChip meaning={STATUS_MEANING.WAITING}>Awaiting an answer</StatusChip>{' '}
          <StatusChip meaning={STATUS_MEANING.DONE}>Filed</StatusChip>{' '}
          <StatusChip meaning={STATUS_MEANING.ATTENTION}>In progress</StatusChip>{' '}
          <StatusChip meaning={STATUS_MEANING.PROBLEM}>Overdue</StatusChip>{' '}
          <StatusChip meaning={STATUS_MEANING.INACTIVE}>Not started</StatusChip>
        </p>
      </Specimen>
      <Specimen name="Badge">
        <p>
          <Badge tone={BADGE_TONE.WAITING} count={3} label="3 await your answer" />{' '}
          <Badge tone={BADGE_TONE.ATTENTION} count={2} label="2 omissions" />{' '}
          <Badge tone={BADGE_TONE.PLAIN} count={12} label="12 clients" />
        </p>
      </Specimen>
      <Specimen name="Button, subtle">
        <p>
          <Button variant={BUTTON_VARIANT.SUBTLE}>Clear the filters</Button>{' '}
          <Button variant={BUTTON_VARIANT.SUBTLE_TINTED}>
            <Plus aria-hidden="true" />
            Add a source
          </Button>{' '}
          <Button variant={BUTTON_VARIANT.SUBTLE_TINTED} disabled>
            <Plus aria-hidden="true" />
            Add a source
          </Button>
        </p>
      </Specimen>
      <Specimen name="Callout">
        <Callout intent={CALLOUT_INTENT.INFO} title="An organization follows this report" action={null}>
          Banca Verde SA can read this report as you fill it in, unfinished answers included. Your organization’s
          administrator can stop this on the access page.
        </Callout>
        <Callout
          intent={CALLOUT_INTENT.TOOL}
          title="Carbon calculator"
          action={<Button variant={BUTTON_VARIANT.SECONDARY}>Work it out from my bills</Button>}
        >
          Enter the figures from your energy bills, in the units they use, and the calculator works them out.
        </Callout>
        <Callout intent={CALLOUT_INTENT.SUCCESS} title="Report filed" action={null}>
          It can still be read and downloaded.
        </Callout>
        <Callout intent={CALLOUT_INTENT.WARNING} title="Two answers are missing" action={null}>
          The report cannot be filed until they are given.
        </Callout>
        <Callout intent={CALLOUT_INTENT.ERROR} title="The export failed" action={null}>
          No file was made. Try again.
        </Callout>
      </Specimen>
      <Specimen name="Banner">
        <Banner intent={CALLOUT_INTENT.WARNING} title="Read-only" action={<Button>Open the period</Button>}>
          This period is closed.
        </Banner>
      </Specimen>
    </>
  );
}
