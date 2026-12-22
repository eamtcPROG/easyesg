import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WizardModuleGroup } from './wizard-module-group';
import { WIZARD_STEP_STATE } from './wizard-step-vocabulary';

describe('WizardModuleGroup', () => {
  const segments = [
    { key: 'B1', state: WIZARD_STEP_STATE.IN_PROGRESS },
    { key: 'B2', state: WIZARD_STEP_STATE.COMPLETE },
    { key: 'B6', state: WIZARD_STEP_STATE.OMITTED },
  ];

  it('labels its list by the group’s name, rather than heading it above the page’s one h1', () => {
    render(
      <WizardModuleGroup name="Basic Module" count="1 of 2 done" segments={segments} note="B6 is not counted.">
        <li>B1</li>
      </WizardModuleGroup>,
    );

    expect(screen.getByRole('list', { name: 'Basic Module' })).toBeInTheDocument();
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByText('1 of 2 done')).toBeVisible();
    expect(screen.getByText('B6 is not counted.')).toBeVisible();
  });

  it('draws one segment per step, in their order, hidden from assistive technology', () => {
    const { container } = render(
      <WizardModuleGroup name="Basic Module" count="1 of 2 done" segments={segments}>
        <li>B1</li>
      </WizardModuleGroup>,
    );

    const drawn = container.querySelectorAll('[data-state]');
    expect([...drawn].map((segment) => segment.getAttribute('data-state'))).toEqual([
      WIZARD_STEP_STATE.IN_PROGRESS,
      WIZARD_STEP_STATE.COMPLETE,
      WIZARD_STEP_STATE.OMITTED,
    ]);
    expect(drawn[0]?.parentElement).toHaveAttribute('aria-hidden', 'true');
  });

  it('draws no note when nothing is discounted or waiting', () => {
    const { container } = render(
      <WizardModuleGroup name="Basic Module" count="0 of 1 done" segments={segments.slice(0, 1)}>
        <li>B1</li>
      </WizardModuleGroup>,
    );

    // The note is the group's one paragraph: its heading line is phrasing content, which a `<summary>` can hold.
    expect(container.querySelector('p')).toBeNull();
  });

  it('folds to its heading line, and opens from it with no script (task 290)', () => {
    const { container } = render(
      <WizardModuleGroup name="Comprehensive Module" count="8 of 9 done" segments={segments} note="Any order." folded>
        <li>C1</li>
      </WizardModuleGroup>,
    );

    // A native disclosure: the browser folds it, so the list opens before the page is interactive.
    const group = container.querySelector('details');
    expect(group).not.toHaveAttribute('open');
    const heading = container.querySelector('summary');
    expect(heading).toHaveTextContent('Comprehensive Module8 of 9 done');
    expect(screen.getByText('C1')).not.toBeVisible();
    expect(screen.getByText('Any order.')).not.toBeVisible();
    // The bar stays: it is the group's progress, which is what a folded line is for.
    expect(heading?.querySelectorAll('[data-state]')).toHaveLength(3);
  });

  it('stands open, with no control, where the caller folds nothing', () => {
    const { container } = render(
      <WizardModuleGroup name="Basic Module" count="1 of 2 done" segments={segments}>
        <li>B1</li>
      </WizardModuleGroup>,
    );

    // The marketing home draws one group and nothing to choose between, so it takes no control.
    expect(container.querySelector('details')).toBeNull();
    expect(screen.getByText('B1')).toBeVisible();
  });

  it('is open and may be folded where it holds the open step', () => {
    const { container } = render(
      <WizardModuleGroup name="Basic Module" count="1 of 2 done" segments={segments} folded={false}>
        <li>B1</li>
      </WizardModuleGroup>,
    );

    expect(container.querySelector('details')).toHaveAttribute('open');
    expect(screen.getByText('B1')).toBeVisible();
  });
});
