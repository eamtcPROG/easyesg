import { PROBLEM_TYPE, type ExportLanguage } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import ro from '@/messages/ro.json';
import { requestExportAction } from '../../actions/actions';
import { ExportDialogue } from './export-dialogue';

vi.mock('../../actions/actions', () => ({ requestExportAction: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

const WORDS = ro.organization.exports.dialogue;
const LANGUAGES: readonly ExportLanguage[] = [
  { locale: 'ro', labelStanding: 'platform_authored' },
  { locale: 'en', labelStanding: 'official' },
  { locale: 'ru', labelStanding: 'platform_authored' },
];

const draw = () => {
  render(
    <NextIntlClientProvider locale="ro" messages={ro}>
      <ExportDialogue reportId="r1" entityId="e1" readOnly={null} languages={LANGUAGES} initialLanguage="ro" />
    </NextIntlClientProvider>,
  );
  return userEvent.setup();
};

beforeEach(() => {
  vi.clearAllMocks();
});

/** S-11's two decisions and the foot that names what they make (task 291). */
describe('ExportDialogue', () => {
  it('names its two groups without the numbers drawn beside them', () => {
    draw();
    expect(screen.getByRole('radiogroup', { name: WORDS.format })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: WORDS.language })).toBeInTheDocument();
  });

  it('names the file about to be made as the choices move', async () => {
    const user = draw();
    expect(screen.getByText('PDF în Română')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Excel' }));
    await user.click(screen.getByRole('radio', { name: 'English' }));
    expect(screen.getByText('Excel în English')).toBeInTheDocument();
    expect(screen.queryByText('PDF în Română')).toBeNull();
  });

  it('offers one way on while the findings are listed — the warning’s, which carries them', async () => {
    vi.mocked(requestExportAction).mockResolvedValue({
      status: API_OUTCOME.Problem,
      problem: { type: PROBLEM_TYPE.ExportFindingsUnacknowledged, status: 409, title: 'x' },
    });
    const user = draw();
    await user.click(screen.getByRole('button', { name: WORDS.submit }));

    expect(await screen.findByRole('button', { name: 'Exportați oricum' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: WORDS.submit })).toBeNull();
    // The foot still says which file it is about.
    expect(screen.getByText('PDF în Română')).toBeInTheDocument();
  });
});
