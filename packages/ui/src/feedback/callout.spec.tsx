import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button } from '../primitives/button';
import { Callout } from './callout';
import { CALLOUT_INTENT } from './callout-vocabulary';
import styles from './callout.module.css';

/**
 * The action slot (24 Oct 2026). An empty slot was a flex item for `action={null}` — the shape 34 callers pass — and
 * its 8px gap left every such callout 24px under its text against 16px above it, measured on the component canvas at
 * 93px where the padding and the text add to 85.
 */
describe('Callout (§11.5)', () => {
  it('draws no action slot when the next step is already in the message', () => {
    render(
      <Callout intent={CALLOUT_INTENT.INFO} title="Raportul se poate depune" action={null}>
        Toate modulele sunt completate.
      </Callout>,
    );
    // Beside the icon: the message, and nothing after it.
    const content = screen.getByRole('status').lastElementChild;
    expect(content?.children).toHaveLength(1);
  });

  it('draws the action after the message when there is one', () => {
    render(
      <Callout intent={CALLOUT_INTENT.ERROR} title="Exportul a eșuat" action={<Button>Reîncercați</Button>}>
        Fișierul nu a putut fi generat.
      </Callout>,
    );
    const content = screen.getByRole('alert').lastElementChild;
    expect(content?.children).toHaveLength(2);
    expect(content?.lastElementChild).toContainElement(screen.getByRole('button', { name: 'Reîncercați' }));
  });

  it('takes the mark of what it is about in place of its intent’s, still decoration (task 290)', () => {
    const { container } = render(
      <Callout intent={CALLOUT_INTENT.INFO} icon={<svg data-testid="eye" />} title="O organizație urmărește raportul" action={null}>
        Poate citi raportul pe măsură ce îl completați.
      </Callout>,
    );

    expect(screen.getByTestId('eye').parentElement).toHaveAttribute('aria-hidden', 'true');
    // In place of it, not beside it: one circle holds one mark.
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  it.each([
    [CALLOUT_INTENT.WARNING, 'alert'],
    [CALLOUT_INTENT.ERROR, 'alert'],
    [CALLOUT_INTENT.INFO, 'status'],
    [CALLOUT_INTENT.TOOL, 'status'],
    [CALLOUT_INTENT.SUCCESS, 'status'],
  ])('announces %s as an %s, in a look of its own', (intent, role) => {
    render(
      <Callout intent={intent} title="Un mesaj" action={null}>
        Ce înseamnă.
      </Callout>,
    );
    expect(styles[intent]).toBeTruthy();
    expect(screen.getByRole(role)).toHaveClass(styles[intent]);
  });
});
