import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Entry } from '@/features/rows';
import { TopBar } from '@/features/TopBar';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { Screen, Txt } from '@/ui';

export default function More() {
  const { t } = useTranslation();
  const manager = useSession((s) => canDo(s.business?.myRole, 'manageMembers'));
  return (
    <Screen tabs header={<TopBar />}>
      <Txt variant="title">{t('more.title')}</Txt>
      <Entry icon="chart-bar" label={t('more.reports')} onPress={() => router.push('/reports')} />
      <Entry icon="receipt" label={t('more.history')} onPress={() => router.push('/sales-history')} />
      {manager && <Entry icon="account-group-outline" label={t('more.team')} onPress={() => router.push('/team')} />}
      {manager && <Entry icon="store-cog-outline" label={t('more.settings')} onPress={() => router.push('/business-settings')} />}
      <Entry icon="truck-outline" label={t('more.suppliers')} onPress={() => router.push('/suppliers')} />
      <Entry icon="shape-outline" label={t('more.products')} onPress={() => router.push('/products')} />
      <Entry icon="account-outline" label={t('more.profile')} onPress={() => router.push('/profile')} />
      <Entry icon="swap-horizontal" label={t('business.switch')} onPress={() => router.push('/businesses')} />
    </Screen>
  );
}
