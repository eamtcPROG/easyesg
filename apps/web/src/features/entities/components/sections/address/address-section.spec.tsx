import type { ReportingEntity } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { reportingEntity } from '@/test/entity-fixture';
import { BALTI_BUILDING } from '@/test/site-fixture';
import { toFields, type EntityFields } from '../../../tools/entity-fields';
import { AddressSection } from './address-section';

const search = vi.hoisted(() => ({ answer: [] as unknown[] | null }));
vi.mock('@/client/addresses/search-addresses', () => ({ searchAddresses: () => Promise.resolve(search.answer) }));

const RECORD = ro.organization.entities.record;
const SEARCH = ro.organization.location.search;

function Harness({ entity, archived }: { readonly entity: ReportingEntity; readonly archived: boolean }) {
  const { control, getValues, setValue, formState } = useForm<EntityFields>({
    mode: 'onTouched',
    defaultValues: toFields(entity),
  });
  return (
    <form>
      <AddressSection form={{ control, getValues, setValue }} archived={archived} />
      <output aria-label="modificat">{String(formState.isDirty)}</output>
    </form>
  );
}

const open = (entity: ReportingEntity, archived = false) =>
  render(
    <NextIntlClientProvider
      locale="ro"
      messages={{ organization: ro.organization, vocabulary: { countries: { MD: 'Republica Moldova' } } }}
    >
      <Harness entity={entity} archived={archived} />
    </NextIntlClientProvider>,
  );
const field = (label: string) => screen.getByRole('textbox', { name: label });
const box = () => screen.getByRole('combobox', { name: RECORD.addressSearch.label });

/** A company's registered address (task 316): found, or typed, and the same four fields either way. */
describe('S-13 · registered address', () => {
  beforeEach(() => {
    search.answer = [BALTI_BUILDING];
  });

  it('fills the street, the town and the postal code from the address chosen, and leaves the second line', async () => {
    open(reportingEntity({ registeredAddressLine1: 'Strada Gării 8', registeredAddressLine2: 'bloc 2', registeredLocality: 'Orhei' }));
    expect(screen.getByLabelText('modificat')).toHaveTextContent('false');

    await userEvent.type(box(), 'independentei 12');
    await userEvent.click(await screen.findByRole('option', { name: /Independenței 12/u }));

    expect(field(RECORD.address.line1)).toHaveValue('Strada Independenței 12');
    expect(field(RECORD.address.line2)).toHaveValue('bloc 2');
    expect(field(RECORD.address.locality)).toHaveValue('Bălți');
    expect(field(RECORD.address.postalCode)).toHaveValue('MD-3100');
    expect(screen.getByLabelText('modificat')).toHaveTextContent('true');
  });

  it('takes the address by hand when the search cannot be reached, and says so', async () => {
    search.answer = null;
    open(reportingEntity());
    await userEvent.type(box(), 'independentei 12');
    expect(await screen.findByText(SEARCH.byHand)).toHaveAttribute('role', 'status');
    await userEvent.type(field(RECORD.address.line1), 'Strada Independenței 12');
    expect(field(RECORD.address.line1)).toHaveValue('Strada Independenței 12');
  });

  it('looks for nothing on an archived company', () => {
    open(reportingEntity({ registeredLocality: 'Orhei' }), true);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(field(RECORD.address.locality)).toBeDisabled();
  });
});
