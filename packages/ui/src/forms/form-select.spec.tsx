import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { FormSelect } from './form-select';
import { FormSummary } from './form-summary';

/**
 * `FormSelect`'s contract, and specifically the failure that has no other detector.
 *
 * A Radix control reports `onValueChange`, not `onChange`. A JSX spread does not check excess
 * properties, so a `FormSelect` wired `onChange={input.onChange}` compiles, renders correctly,
 * opens correctly, highlights correctly — and never tells the form anything. Nothing else in the
 * gate set can see that: typecheck passes, lint passes, and the specimen looks right. So the
 * first test here chooses an option and asserts the value reached `handleSubmit`.
 */
interface Invitation {
  role: string;
}

/**
 * jsdom implements neither of these, and Radix Select calls both while opening. Stubbed rather
 * than the menu left untested, because the untested half is the half this file exists for.
 */
beforeAll(() => {
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

const ROLES = [
  { value: 'editor', label: 'Editor', description: 'Enters and changes report data.' },
  { value: 'viewer', label: 'Viewer', description: 'Reads everything, changes nothing.' },
];

function InviteForm({ onValid = vi.fn() }: { onValid?: (values: Invitation) => void }) {
  const { control, handleSubmit } = useForm<Invitation>({ defaultValues: { role: '' } });

  return (
    <form onSubmit={(event) => void handleSubmit(onValid)(event)} noValidate>
      <FormSummary control={control} title="Some fields need attention" />
      <FormSelect
        control={control}
        name="role"
        label="Role in this organisation"
        placeholder="Choose a role"
        options={ROLES}
        rules={{ required: 'Choose a role before sending the invitation.' }}
      />
      <button type="submit">Send</button>
    </form>
  );
}

describe('FormSelect', () => {
  it('reports the chosen value to the form', async () => {
    const user = userEvent.setup();
    const onValid = vi.fn();
    render(<InviteForm onValid={onValid} />);

    await user.click(screen.getByRole('combobox', { name: 'Role in this organisation' }));
    await user.click(await screen.findByRole('option', { name: /Editor/ }));
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(onValid).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'editor' }),
      expect.anything(),
    );
  });

  /** `''` is "nothing chosen" on both sides of the binding — see `useBoundField`. */
  it('shows the placeholder until something is chosen', () => {
    render(<InviteForm />);
    expect(screen.getByRole('combobox', { name: 'Role in this organisation' })).toHaveTextContent(
      'Choose a role',
    );
  });

  /**
   * A choice is the end of a select's use, so it is judged at the choice. Chosen by pointer, a Radix trigger is never
   * focused before its menu opens and so never blurs — under `onTouched` an error raised before the choice (a `deps`
   * rule, a `trigger`) outlived a valid value until some later blur, and on A-04 that blur was the press on the submit
   * button: the error left, the button moved up from under the pointer, and the click landed beside it (10 Dec 2026).
   */
  it('judges the field again when an option is chosen, without waiting for a blur', async () => {
    const user = userEvent.setup();
    function TouchedForm() {
      const { control, trigger } = useForm<Invitation>({ mode: 'onTouched', defaultValues: { role: '' } });
      return (
        <form noValidate>
          <FormSelect
            control={control}
            name="role"
            label="Role in this organisation"
            placeholder="Choose a role"
            options={ROLES}
            rules={{ required: 'Choose a role before sending the invitation.' }}
          />
          <button type="button" onClick={() => void trigger('role')}>
            Judge
          </button>
        </form>
      );
    }
    render(<TouchedForm />);

    await user.click(screen.getByRole('button', { name: 'Judge' }));
    expect(await screen.findByText('Choose a role before sending the invitation.')).toBeInTheDocument();

    // As a browser does it by mouse, which `user.click` does not: Radix cancels the trigger's pointerdown, so no
    // mousedown follows and the trigger takes no focus — `user.click` would focus it, and the menu's opening blur it. The
    // trigger's own release ends that click, which the open menu swallows by design; jsdom's pointer events carry no
    // `pointerType` of their own, so every press names the mouse.
    const mouse = { button: 0, ctrlKey: false, pointerType: 'mouse' };
    const combobox = screen.getByRole('combobox', { name: 'Role in this organisation' });
    fireEvent.pointerDown(combobox, mouse);
    const editor = await screen.findByRole('option', { name: /Editor/ });
    fireEvent.pointerUp(combobox, mouse);
    fireEvent.pointerDown(editor, mouse);
    fireEvent.pointerUp(editor, mouse);
    await waitFor(() => expect(combobox).toHaveTextContent('Editor'));

    await waitFor(() => expect(screen.queryByText('Choose a role before sending the invitation.')).not.toBeInTheDocument());
    expect(combobox).not.toHaveAttribute('aria-invalid', 'true');
  });

  /**
   * The id agreement the whole layer exists for: the summary derives the same id from the same
   * `control`, so its link reaches the trigger without either side declaring a constant.
   */
  it('links the summary entry to the control that failed', async () => {
    const user = userEvent.setup();
    render(<InviteForm />);

    await user.click(screen.getByRole('button', { name: 'Send' }));

    const entry = await screen.findByRole('link', {
      name: 'Choose a role before sending the invitation.',
    });
    const trigger = screen.getByRole('combobox', { name: 'Role in this organisation' });
    expect(entry).toHaveAttribute('href', `#${trigger.id}`);
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
  });
});
