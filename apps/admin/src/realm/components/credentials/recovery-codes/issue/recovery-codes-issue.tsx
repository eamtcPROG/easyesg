import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';
import { ADMIN_CREDENTIALS_QUERY_KEY, issueAdminRecoveryCodes } from '../../../../queries/credentials';
import { CREDENTIALS_EVENT } from '../../../../tools/credentials-state';
import { RECOVERY_CODES_STANDING, type CodesStanding } from '../../../../tools/recovery-codes-standing';
import { useCredentials } from '../../shared/credentials-context';
import { ReauthForm } from '../../shared/reauth-form';

/**
 * The recovery-code card, open on a new set (tasks 151, 294; UC-212 step three): the current password, under what the set
 * will do — end the codes still unspent where there are any (UX-70), and otherwise that it is shown once, which is
 * useful to know before it appears.
 */
export function RecoveryCodesIssue({ standing }: { readonly standing: CodesStanding }) {
  const t = useTranslations('realm.credentials.recoveryCodes');
  const queryClient = useQueryClient();
  const { settle } = useCredentials();

  const issue = useMutation({
    mutationFn: issueAdminRecoveryCodes,
    onSuccess: (outcome) =>
      settle(outcome, (issued) => ({
        type: CREDENTIALS_EVENT.CODES_ISSUED,
        codes: issued.recoveryCodes,
      })),
    // The count and the date move with a new set. On the hook rather than per call: the codes on screen
    // replace this form, and a per-call callback does not run once its component has unmounted.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ADMIN_CREDENTIALS_QUERY_KEY }),
  });

  return (
    <ReauthForm
      help={t(standing.kind === RECOVERY_CODES_STANDING.REMAINING ? 'reissueHelp' : 'issueHelp')}
      submitLabel={t(standing.kind === RECOVERY_CODES_STANDING.NONE_ISSUED ? 'issue' : 'reissue')}
      onConfirm={({ password, clear }) => issue.mutate({ password }, { onSettled: clear })}
    />
  );
}
