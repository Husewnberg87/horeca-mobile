import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useInventory, useOverview, useRefreshBusiness, useSales, useTodaySales } from '@/features/queries';
import { TopBar } from '@/features/TopBar';
import { formatMoney, formatNumber, formatQuantity, formatTime } from '@/lib/format';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { Button, Card, QueryState, Row, Screen, StatusPill, Txt } from '@/ui';

export default function Home() {
  const role = useSession((s) => s.business?.myRole);
  const refresh = useRefreshBusiness();
  return (
    <Screen header={<TopBar />} onRefresh={refresh}>
      {canDo(role, 'viewRevenue') ? <ManagerHome /> : <EmployeeHome />}
    </Screen>
  );
}

function ManagerHome() {
  const { t, i18n } = useTranslation();
  const sales = useTodaySales();
  const overview = useOverview();
  const lang = i18n.language;
  return (
    <>
      <QueryState query={sales} />
      {sales.data && (
        <Card>
          <Txt color="muted">{t('home.todaySales')}</Txt>
          <Txt variant="figure">{formatMoney(sales.data.totalRevenue, lang)}</Txt>
          <Txt variant="small" color="muted">{`${formatNumber(sales.data.itemsSold, lang)} · ${t('home.itemsSold')}`}</Txt>
        </Card>
      )}
      <Row>
        <Button title={t('home.newSale')} icon="cash-register" onPress={() => router.navigate('/sell')} style={{ flex: 1 }} />
        <Button title={t('home.stockIn')} icon="archive-outline" kind="secondary" onPress={() => router.navigate('/stock')} style={{ flex: 1 }} />
      </Row>
      {overview.data && (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="heading">{t('home.overview')}</Txt>
            <Txt variant="small" color="muted">{t('home.total', { count: overview.data.totalItems })}</Txt>
          </Row>
          <Row style={{ gap: 8 }}>
            {([['IN_STOCK', overview.data.inStock], ['LOW_STOCK', overview.data.lowStock], ['OUT_OF_STOCK', overview.data.outOfStock]] as const).map(([status, n]) => (
              <Card key={status} style={{ flex: 1, padding: 12, alignItems: 'flex-start' }}>
                <Txt variant="title">{String(n)}</Txt>
                <StatusPill status={status} />
              </Card>
            ))}
          </Row>
        </>
      )}
      <RunningLow />
    </>
  );
}

function EmployeeHome() {
  const { t, i18n } = useTranslation();
  const userId = useSession((s) => s.user?.id);
  const sales = useSales();
  const mine = sales.data?.filter((s) => s.soldBy === userId).slice(0, 5);
  return (
    <>
      <Button title={t('home.newSale')} icon="cash-register" onPress={() => router.navigate('/sell')} />
      <Row>
        <Button title={t('home.stockIn')} icon="archive-outline" kind="secondary" onPress={() => router.navigate('/stock')} style={{ flex: 1 }} />
        <Button title={t('home.logWaste')} icon="trash-can-outline" kind="secondary" onPress={() => router.navigate('/stock')} style={{ flex: 1 }} />
      </Row>
      <RunningLow />
      <Txt variant="heading">{t('home.recentSales')}</Txt>
      <QueryState query={sales} />
      {mine?.length === 0 && <Txt color="muted">{t('home.noSales')}</Txt>}
      {mine?.map((sale) => (
        <Card key={sale.id}>
          <Row>
            <View style={{ flex: 1 }}>
              <Txt bold>{sale.items.map((i) => `${i.recipeName} ×${i.quantity}`).join(', ')}</Txt>
              <Txt variant="small" color="muted">{formatTime(sale.createdAt)}</Txt>
            </View>
            <Txt variant="heading">{formatMoney(sale.totalAmount, i18n.language)}</Txt>
          </Row>
        </Card>
      ))}
    </>
  );
}

function RunningLow() {
  const { t, i18n } = useTranslation();
  const inventory = useInventory();
  const low = inventory.data?.filter((i) => i.status !== 'IN_STOCK');
  return (
    <>
      <Txt variant="heading">{t('home.runningLow')}</Txt>
      <QueryState query={inventory} />
      {low?.length === 0 && <Txt color="muted">{t('home.allGood')}</Txt>}
      {low?.map((item) => (
        <Card key={item.id} onPress={() => router.push(`/stock-item/${item.id}`)}>
          <Row>
            <View style={{ flex: 1 }}>
              <Txt bold>{item.productName}</Txt>
              <Txt variant="small" color="muted">
                {t('home.minimum', {
                  qty: formatQuantity(item.currentQuantity, item.unit, i18n.language),
                  min: formatQuantity(item.minimumStockThreshold, item.unit, i18n.language),
                })}
              </Txt>
            </View>
            <StatusPill status={item.status} />
          </Row>
        </Card>
      ))}
    </>
  );
}
