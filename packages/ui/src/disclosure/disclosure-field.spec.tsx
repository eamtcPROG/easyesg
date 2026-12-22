import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DisclosureField, FIELD_TONE } from './disclosure-field';

/**
 * The anatomy's rules, not its appearance.
 *
 * §6.2 is the source's only screen-level layout diagram, which makes this anatomy normative — so what
 * is worth pinning is the part a later edit could quietly drop: the always-present declaration, the
 * read-only rule, and the grouping that makes three controls read as one question.
 */
const base = {
  label: 'Total energy consumption',
  help: 'All energy the undertaking consumed in the reporting year.',
  notAvailable: <button type="button">Mark not available</button>,
  children: <input aria-label="Total energy consumption" />,
};

describe('DisclosureField (§6.2, §11.5)', () => {
  it('names the question once, and groups every control under it', () => {
    render(<DisclosureField {...base} unit={<span>MWh</span>} />);

    // Without the accessible group, a reporter tabbing forty fields hears the input, the unit and
    // the carry-forward control as three unattached stops per question.
    expect(screen.getByRole('group', { name: base.label })).toBeInTheDocument();
    expect(screen.getByText('MWh')).toBeInTheDocument();
  });

  it('always offers the not-available declaration (UX-15)', () => {
    render(<DisclosureField {...base} />);

    // "A first-class action, not an alternative discovered after failing to answer" — so it is here
    // with no value entered and with nothing wrong.
    expect(screen.getByRole('button', { name: 'Mark not available' })).toBeInTheDocument();
  });

  it('shows help without anything being opened (UX-17)', () => {
    render(<DisclosureField {...base} moreLabel="Why this is asked" more={<p>Standard reference.</p>} />);

    expect(screen.getByText(base.help)).toBeVisible();
    // The rationale sits behind progressive disclosure; the answer does not depend on opening it.
    expect(screen.getByText('Standard reference.')).not.toBeVisible();
  });

  it('removes the affordances in read-only and keeps the question (UX-13)', () => {
    render(
      <DisclosureField
        {...base}
        readOnly
        priorPeriod={<span>Prior period: 1 240 MWh</span>}
        carryForward={<button type="button">Carry forward</button>}
      />,
    );

    // Same layout, affordances gone — not a disabled control that reads as a field someone failed
    // to fill in.
    expect(screen.getByRole('group', { name: base.label })).toBeInTheDocument();
    expect(screen.getByText('Prior period: 1 240 MWh')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark not available' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Carry forward' })).not.toBeInTheDocument();
  });

  it('keeps the history footer on a read-only field, where the affordances go (UX-68, UX-13)', () => {
    render(<DisclosureField {...base} readOnly history={<button type="button">Changed 4 times · history</button>} />);

    // The history reads, it never writes: a locked report's trail is still the reader's to open.
    expect(screen.getByRole('button', { name: 'Changed 4 times · history' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark not available' })).toBeNull();
  });

  it('carries the comparative and its carry-forward together (FR-46, FR-47)', () => {
    render(
      <DisclosureField
        {...base}
        priorPeriod={<span>Prior period: 1 240 MWh</span>}
        carryForward={<button type="button">Carry forward</button>}
      />,
    );

    expect(screen.getByText('Prior period: 1 240 MWh')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Carry forward' })).toBeInTheDocument();
  });

  it('announces a verdict without interrupting, and carries its tone', () => {
    render(<DisclosureField {...base} message="Higher than last year." messageTone={FIELD_TONE.WARNING} />);

    // `status`, not `alert`: forty alerts on one step would make the step unusable.
    const message = screen.getByRole('status');
    expect(message).toHaveTextContent('Higher than last year.');
    expect(message).toHaveAttribute('data-tone', FIELD_TONE.WARNING);
  });

  it('gives the slot the ids its control is described by: the help, then the message (UX-17; task 241)', () => {
    render(
      <DisclosureField
        {...base}
        helpId="energy-help"
        messageId="energy-message"
        message="Higher than last year."
        messageTone={FIELD_TONE.WARNING}
      >
        <textarea aria-label={base.label} aria-describedby="energy-help energy-message" />
      </DisclosureField>,
    );

    // The help is visible by default (UX-17); without its id on the anatomy's element a screen reader on the control
    // hears the question and never the sentence that says how to answer it — task 79.2's finding.
    expect(screen.getByRole('textbox', { name: base.label })).toHaveAccessibleDescription(
      `${base.help} Higher than last year.`,
    );
  });

  it('draws no message element for its id to name when there is no message', () => {
    render(<DisclosureField {...base} helpId="energy-help" messageId="energy-message" />);

    // The caller references the message's id only when it passes a message, and this is the anatomy's half of that.
    expect(document.getElementById('energy-help')).toHaveTextContent(base.help);
    expect(document.getElementById('energy-message')).toBeNull();
  });

  it('ends in one quiet row: last year, its reuse, the history, then the declaration at the end (task 290)', () => {
    const { container } = render(
      <DisclosureField
        {...base}
        priorPeriod={<span>Prior period: 1 240 MWh</span>}
        carryForward={<button type="button">Use last year’s answer</button>}
        history={<button type="button">Changed once · history</button>}
        more={<p>Standard reference.</p>}
      />,
    );

    // The reading order is the drawn one: what stood before, what may be done with it, what changed, then the way out.
    const foot = container.querySelector('[data-field-foot]');
    expect(foot).toHaveTextContent(/^Prior period: 1 240 MWhUse last year’s answerChanged once · historyMark not available$/u);
  });

  it('draws no foot where a field has nothing to put in it', () => {
    const { container } = render(<DisclosureField {...base} notAvailable={null} readOnly />);

    expect(container.querySelector('[data-field-foot]')).toBeNull();
  });

  it('puts what the reader can do about the message between it and the foot', () => {
    render(
      <DisclosureField
        {...base}
        notAvailable={null}
        message="Not measured this year."
        act={<button type="button">Answer after all</button>}
        history={<button type="button">Changed once · history</button>}
      />,
    );

    const act = screen.getByRole('button', { name: 'Answer after all' });
    expect(screen.getByRole('status').compareDocumentPosition(act)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(act.compareDocumentPosition(screen.getByRole('button', { name: /history/u }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('leaves the help out where the group around the field has said it', () => {
    const { container } = render(<DisclosureField {...base} help={null} />);

    expect(container.querySelector('section > p')).toBeNull();
  });

  it('says where the value may be changed at its source, beside the marker', () => {
    render(<DisclosureField {...base} marker="From the company record" source={<a href="/entities/1">Edit in the record</a>} />);

    expect(screen.getByRole('link', { name: 'Edit in the record' })).toBeInTheDocument();
  });
});
