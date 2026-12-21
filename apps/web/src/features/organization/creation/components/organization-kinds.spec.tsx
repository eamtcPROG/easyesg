import { ORGANIZATION_TYPE, type OrganizationType } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import ro from '@/messages/ro.json';
import { OrganizationKinds } from './organization-kinds';

/**
 * S-04's joined list (task 287): the platform's own radios, so one group named by its question, one answer at a time, and
 * the keyboard's contract with it — which is what a list drawn by hand loses first.
 */
const WORDS = ro.organization.create;

function Held() {
  const [type, setType] = useState<OrganizationType>(ORGANIZATION_TYPE.DIRECT_SME);
  return (
    <NextIntlClientProvider locale="ro" messages={{ organization: ro.organization }}>
      <OrganizationKinds value={type} onValueChange={setType} />
    </NextIntlClientProvider>
  );
}

describe('S-04 · what is being set up', () => {
  it('is one group under its question, the company chosen first', () => {
    render(<Held />);

    expect(screen.getByRole('radiogroup', { name: WORDS.typeLabel })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { checked: true })).toHaveAccessibleName(
      new RegExp(`^${WORDS.typeCompany}`, 'u'),
    );
  });

  it('is chosen by pressing anywhere on a row, its description included', async () => {
    render(<Held />);

    await userEvent.click(screen.getByText(WORDS.typeFirmDescription));

    expect(screen.getByRole('radio', { checked: true })).toHaveAttribute('value', ORGANIZATION_TYPE.ADVISOR);
  });
});
