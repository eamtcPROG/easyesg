import { act, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { formats } from '@/i18n/formats';
import ro from '@/messages/ro.json';
import type { ContactReport } from '../../tools/contact-reports';
import type { ContactFields } from '../../tools/contact-request';
import { KnownFacts } from './known-facts';

/**
 * What travels with a request (S-34; tasks 236, 275.2). The factor set is the one fact that arrives on its own, so what
 * is held here is that every other fact is drawn without it, and that one nobody could read is left out rather than
 * drawn empty.
 */
const KNOWN = ro.help.contact.known;

const aReport = (factorSet: ContactReport['factorSet']): ContactReport => ({
  id: 'r1',
  entityName: 'Brutăria Lina',
  fiscalYear: 2026,
  scope: 'basic',
  taxonomyVersion: '2026-05-01',
  factorSet,
});

function Facts({ report }: { readonly report: ContactReport }) {
  const { control } = useForm<ContactFields>({
    defaultValues: { topic: '', question: '', replyLocale: 'ro', name: '', email: '', report: 'r1', module: '' },
  });
  return (
    <KnownFacts
      control={control}
      reader={{ accountId: 'a1', name: 'Ana Popescu', email: 'ana@example.md', organizationName: 'Lina', role: 'editor' }}
      reports={[report]}
      locale="ro"
      browser={null}
    />
  );
}

const draw = (report: ContactReport) =>
  act(async () => {
    render(
      <NextIntlClientProvider locale="ro" messages={ro} formats={formats} timeZone="Europe/Chisinau">
        <Facts report={report} />
      </NextIntlClientProvider>,
    );
    await Promise.resolve();
  });

describe('KnownFacts', () => {
  it('sets out the chosen report while its factor set is still being read, and names the set once it is', async () => {
    const { promise, resolve } = Promise.withResolvers<string | null>();
    await draw(aReport(promise));

    expect(screen.getByText('Ana Popescu')).toBeInTheDocument();
    expect(screen.getByText('2026-05-01')).toBeInTheDocument();
    expect(screen.queryByText(KNOWN.factorSet)).toBeNull();

    await act(async () => {
      resolve('2026.1');
      await promise;
    });
    expect(screen.getByText(KNOWN.factorSet)).toBeInTheDocument();
    expect(screen.getByText('2026.1')).toBeInTheDocument();
  });

  it('names no factor set where none could be read', async () => {
    await draw(aReport(Promise.resolve(null)));
    expect(screen.getByText('2026-05-01')).toBeInTheDocument();
    expect(screen.queryByText(KNOWN.factorSet)).toBeNull();
  });
});
