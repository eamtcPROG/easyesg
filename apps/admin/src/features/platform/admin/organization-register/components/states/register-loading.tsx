import { useTranslations } from 'use-intl';
import { ListLoading } from '~/shared/list-loading';
import { RegisterPage } from '../page/register-page';

/** §8.1's *loading — initial* for A-02: the title the screen keeps, over the table's place held. */
export function RegisterLoading() {
  const t = useTranslations('platform.organizations');
  return (
    <RegisterPage>
      <ListLoading label={t('loading')} />
    </RegisterPage>
  );
}
