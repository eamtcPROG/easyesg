import { useTranslations } from 'use-intl';
import { BackLink } from '~/shared/back-link';
import { ScreenPage } from '~/shared/screen-page';
import type { ConsoleOperator } from '../../../tools/console-operator';
import { consoleHomeFor } from '../../../tools/console-home';
import type { CredentialsArrival } from '../../../tools/credentials-arrival';
import { CredentialsArrivalNotice } from '../arrival/credentials-arrival-notice';
import { FactorSection } from '../factor/section/factor-section';
import { PasswordSection } from '../password/password-section';
import { RecoveryCodesSection } from '../recovery-codes/section/recovery-codes-section';
import { CredentialsProvider } from '../shared/credentials-context';

/**
 * A-19 · My credentials · PA, BO · UC-212 · Record (tasks 151, 294) — the operator's own password, second
 * factor and recovery codes, changed without another operator acting (FR-80).
 *
 * **The file is a composition and nothing else**, S-28's `credentials-board.tsx` shape: the state is
 * `shared/credentials-context.tsx`'s, and each card takes what it needs from it. The order is the reading order.
 *
 * **A sibling of S-28, not a variant** (`design_spec.md` §5.2 A-19): NFR-65 keeps the realms'
 * credentials disjoint, so the two screens share a shape and no code. What differs is recorded where
 * it differs — the state module says why the enrolling step keeps the password and why a notice names its card.
 *
 * The description names the account by its address, the only name an operator account holds
 * (UX-137). There is no change attribution, S-28's reason: a credential has none worth showing.
 */
export function CredentialsScreen({
  account,
  arrival,
  from,
}: {
  readonly account: ConsoleOperator;
  readonly arrival: CredentialsArrival | undefined;
  /** The page the account menu was opened from, already checked to be this console's (task 203.5). */
  readonly from: string | undefined;
}) {
  const t = useTranslations('realm.credentials');

  return (
    <CredentialsProvider arrival={arrival}>
      <ScreenPage
        // §4.7's *↩ to origin, console home when none* (task 203.5). A-01's recovery lands here with no origin.
        back={<BackLink href={from ?? consoleHomeFor(account)}>{t('back')}</BackLink>}
        title={t('title')}
        description={t.rich('summary', {
          email: account.email,
          account: (address) => <strong className="font-semibold [overflow-wrap:anywhere]">{address}</strong>,
        })}
      >
        <div className="flex max-w-[48rem] flex-col gap-[var(--space-6)]">
          <CredentialsArrivalNotice />
          <PasswordSection />
          <FactorSection />
          <RecoveryCodesSection />
        </div>
      </ScreenPage>
    </CredentialsProvider>
  );
}
