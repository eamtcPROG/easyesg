import { useTranslations } from 'next-intl';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import styles from '../../styles/access.module.css';

/** Why the dialogue offers no role to choose. */
export const ROLE_REASON = { ONLY_ADMINISTRATOR: 'onlyAdministrator', UNKNOWN_PERSON: 'unknownPerson' } as const;

export type RoleReason = (typeof ROLE_REASON)[keyof typeof ROLE_REASON];

/** The role dialogue with nothing to choose (task 289): why, and what the reader can do instead. */
export function RoleNotice({ reason }: { readonly reason: RoleReason }) {
  const t = useTranslations(`${ACCESS_MESSAGES}.roleDialog`);
  return <p className={`t-body ${styles.lede}`}>{t(`${reason}.body`)}</p>;
}
