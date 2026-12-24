import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { adminCredentialsQuery } from '../../../../queries/credentials';
import { readCredentialsOutcome } from '../../../../tools/credentials-read';
import { CREDENTIALS_SECTION, CREDENTIALS_STAGE } from '../../../../tools/credentials-state';
import { REALM_READ } from '../../../../tools/realm-read';
import { RECOVERY_CODES_STANDING, recoveryCodesStandingOf } from '../../../../tools/recovery-codes-standing';
import { SessionEnded } from '../../../shared/session-ended';
import { CredentialCard } from '../../shared/credential-card';
import { useCredentials } from '../../shared/credentials-context';
import { RecoveryCodesIssue } from '../issue/recovery-codes-issue';
import { RecoveryCodesIssued } from '../issue/recovery-codes-issued';
import { RecoveryCodesState } from '../standing/recovery-codes-state';
import { RecoveryCodesWarning } from '../standing/recovery-codes-warning';
import { RecoveryCodesLoading } from '../states/recovery-codes-loading';
import { RecoveryCodesUnavailable } from '../states/recovery-codes-unavailable';

/**
 * A-19's recovery-code card (tasks 151, 294). **The section reads and picks the arm** — and it is the only card on the
 * screen that reads, so its failure is the screen's *partial* state: the password and the second factor above stay usable
 * while this one offers a retry of its own. Until the read answers, the card has no pill and nothing to offer.
 *
 * **Codes just issued take the card over, whatever the read says**, because they are shown once:
 * nothing a refetch answers may replace them before the reader puts them away.
 *
 * **A 401 is a session that ended**, and goes to A-01 with this address. **A 403 draws the retry**:
 * both privilege levels hold credentials, so a refusal of this read is not a boundary the screen has a
 * design for — `design_spec.md` §5.2 A-19 marks *error — permission* not applicable.
 */
export function RecoveryCodesSection() {
  const t = useTranslations('realm.credentials.recoveryCodes');
  const format = useFormatter();
  const { stage } = useCredentials();
  const query = useQuery(adminCredentialsQuery());

  const read = query.data === undefined ? null : readCredentialsOutcome(query.data);
  if (read?.kind === REALM_READ.SIGNED_OUT && stage.kind !== CREDENTIALS_STAGE.SHOWING_CODES) return <SessionEnded />;
  const standing = read?.kind === REALM_READ.READY ? recoveryCodesStandingOf(read.credentials) : null;

  const body = (): ReactNode => {
    if (stage.kind === CREDENTIALS_STAGE.SHOWING_CODES) return <RecoveryCodesIssued codes={stage.codes} />;
    if (standing === null) {
      return read === null && !query.isError ? (
        <RecoveryCodesLoading />
      ) : (
        <RecoveryCodesUnavailable onRetry={() => void query.refetch()} />
      );
    }
    if (stage.kind === CREDENTIALS_STAGE.ISSUING_CODES) return <RecoveryCodesIssue standing={standing} />;
    return standing.kind === RECOVERY_CODES_STANDING.REMAINING ? null : <RecoveryCodesWarning standing={standing} />;
  };

  return (
    <CredentialCard
      section={CREDENTIALS_SECTION.RECOVERY_CODES}
      title={t('heading')}
      description={
        standing?.kind === RECOVERY_CODES_STANDING.REMAINING ? (
          <>
            {t('description')}{' '}
            <span>
              {t('remaining', {
                remaining: standing.remaining,
                issuedAt: format.dateTime(standing.issuedAt, 'short'),
              })}
            </span>
          </>
        ) : (
          t('description')
        )
      }
      state={standing === null ? undefined : <RecoveryCodesState standing={standing} />}
      trigger={
        standing === null
          ? null
          : {
              label: t(standing.kind === RECOVERY_CODES_STANDING.NONE_ISSUED ? 'issue' : 'reissue'),
              stage: CREDENTIALS_STAGE.ISSUING_CODES,
            }
      }
    >
      {body()}
    </CredentialCard>
  );
}
