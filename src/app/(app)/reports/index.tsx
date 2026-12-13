import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Entry } from '@/features/rows';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { Header, Screen } from '@/ui';

export default function Reports() {
  const { t } = useTranslation();
  const revenue = useSession((s) => canDo(s.business?.myRole, 'viewRevenue'));
  return (
    <Screen header={<Header title={t('more.reports')} fallback="/more" />}>
      {revenue && <Entry icon="chart-bar" label={t('reports.sales')} onPress={() => router.push('/reports/sales')} />}
      <Entry icon="fire" label={t('reports.most')} onPress={() => router.push('/reports/most-consumed')} />
      <Entry icon="chart-line" label={t('reports.consumption')} onPress={() => router.push('/reports/consumption')} />
      <Entry icon="swap-vertical" label={t('reports.movements')} onPress={() => router.push('/reports/movements')} />
      <Entry icon="alert-circle-outline" label={t('reports.out')} onPress={() => router.push('/reports/out-of-stock')} />
    </Screen>
  );
}
