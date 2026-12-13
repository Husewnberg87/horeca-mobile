import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';
import type { InventoryItem, TodaySale } from '@/api/types';
import { errorText } from '@/features/errorText';
import { useOverview, useTodaySales } from '@/features/queries';
import { SetupChecklist } from '@/features/SetupChecklist';
import { StatusPill } from '@/features/stockParts';
import { TopBar } from '@/features/TopBar';
import { formatMoney, formatQuantity, formatTime } from '@/lib/format';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Card, Screen, Txt } from '@/ui';

export default function Home() {
  const role = useSession((s) => s.business?.myRole);
  return (
    <Screen tabs header={<TopBar />}>
      {canDo(role, 'viewRevenue') ? <ManagerHome /> : <EmployeeHome />}
    </Screen>
  );
}

const openSell = () => router.navigate('/sell');
const openStock = () => router.navigate('/stock');

function ManagerHome() {
  const { t } = useTranslation();
  const sales = useTodaySales();
  return (
    <>
      <SetupChecklist />
      <Part query={sales}>{sales.data && <SalesCard sales={sales.data} />}</Part>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button title={t('home.newSale')} icon="cash-register" onPress={openSell} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title={t('home.stockIn')} icon="archive-outline" kind="secondary" onPress={openStock} />
        </View>
      </View>
      <Overview />
      <RunningLow />
    </>
  );
}

function EmployeeHome() {
  const { t } = useTranslation();
  return (
    <>
      <Button title={t('home.newSale')} icon="cash-register" onPress={openSell} />
      <Button title={t('home.stockIn')} icon="archive-outline" kind="secondary" onPress={openStock} />
      <Button title={t('home.logWaste')} icon="trash-can-outline" kind="secondary" onPress={openStock} />
      <RunningLow />
      <RecentSales />
    </>
  );
}

/** Loading and "Try again" for one part of the screen, so a failure does not blank the rest. */
function Part({ query, children }: { query: { isPending: boolean; data: unknown; error: unknown; refetch: () => unknown }; children: React.ReactNode }) {
  const c = useColors();
  const { t } = useTranslation();
  if (query.isPending) return <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />;
  if (query.error && !query.data) {
    return (
      <>
        <Txt color="outText">{errorText(query.error, t)}</Txt>
        <Button title={t('common.retry')} kind="secondary" onPress={() => void query.refetch()} />
      </>
    );
  }
  return children;
}

function SalesCard({ sales }: { sales: TodaySale[] }) {
  const { t, i18n } = useTranslation();
  // A sale of something without a price has no amount.
  const total = formatMoney(sales.reduce((sum, sale) => sum + (sale.totalAmount ?? 0), 0), i18n.language);
  const count = sales.reduce((sum, sale) => sum + sale.items.reduce((n, item) => n + item.quantity, 0), 0);
  const today = new Date();
  const date = `${t(`date.day${today.getDay()}`)}, ${today.getDate()} ${t(`date.month${today.getMonth()}`)}`;
  return (
    <Card>
      <View accessible accessibilityLabel={`${t('home.todaySales')}, ${total}, ${t('home.sold', { count })}`} style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt color="muted">{t('home.todaySales')}</Txt>
          <Txt variant="label" color="muted">{date}</Txt>
        </View>
        <Txt variant="figure">{total}</Txt>
        <Txt variant="small" color="muted">{t('home.sold', { count })}</Txt>
      </View>
    </Card>
  );
}

function Overview() {
  const c = useColors();
  const { t } = useTranslation();
  const overview = useOverview();
  const data = overview.data;
  // Running low shows the loading and error state of the same request.
  if (!data) return null;
  const counts = [['IN_STOCK', data.inStock], ['LOW_STOCK', data.lowStock], ['OUT_OF_STOCK', data.outOfStock]] as const;
  return (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt variant="heading">{t('home.overview')}</Txt>
        <Txt variant="small" color="muted">{t('home.total', { count: data.totalItems })}</Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {counts.map(([status, count]) => (
          <View
            key={status}
            accessible
            accessibilityLabel={`${t(`status.${status}`)}: ${count}`}
            style={{ flex: 1, gap: 8, padding: 12, alignItems: 'flex-start', borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card }}>
            <Txt variant="title">{count}</Txt>
            <StatusPill status={status} />
          </View>
        ))}
      </View>
    </>
  );
}

function RunningLow() {
  const { t } = useTranslation();
  const overview = useOverview();
  const rank = (item: InventoryItem) => (item.status === 'OUT_OF_STOCK' ? 0 : 1);
  const low = overview.data?.items.filter((i) => i.status !== 'IN_STOCK').sort((a, b) => rank(a) - rank(b));
  return (
    <>
      <Txt variant="heading">{t('home.runningLow')}</Txt>
      <Part query={overview}>
        {low?.length === 0 && <Txt color="muted">{t('home.allGood')}</Txt>}
        {low?.map((item) => <LowRow key={item.id} item={item} />)}
      </Part>
    </>
  );
}

function LowRow({ item }: { item: InventoryItem }) {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const detail = t('home.minimum', {
    qty: formatQuantity(item.currentQuantity, item.unit, i18n.language),
    min: formatQuantity(item.minimumStockThreshold, item.unit, i18n.language),
  });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.productName}, ${t(`status.${item.status}`)}, ${detail}`}
      onPress={() => router.push({ pathname: '/stock-item/[id]', params: { id: item.id } })}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flex: 1 }}>
        <Txt variant="strong">{item.productName}</Txt>
        <Txt variant="small" color="muted">{detail}</Txt>
      </View>
      <StatusPill status={item.status} />
    </Pressable>
  );
}

function RecentSales() {
  const { t, i18n } = useTranslation();
  const userId = useSession((s) => s.user?.id);
  const sales = useTodaySales();
  const mine = sales.data?.filter((s) => s.soldBy === userId).slice(0, 5);
  return (
    <>
      <Txt variant="heading">{t('home.recentSales')}</Txt>
      <Part query={sales}>
        {mine?.length === 0 && <Txt color="muted">{t('home.noSales')}</Txt>}
        {mine?.map((sale) => {
          const items = sale.items.map((i) => `${i.recipeName} ×${i.quantity}`).join(', ');
          const time = formatTime(sale.createdAt);
          const amount = sale.totalAmount == null ? '—' : formatMoney(sale.totalAmount, i18n.language);
          return (
            <Card key={sale.id}>
              <View accessible accessibilityLabel={`${items}, ${time}, ${amount}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Txt variant="strong">{items}</Txt>
                  <Txt variant="small" color="muted">{time}</Txt>
                </View>
                <Txt variant="heading">{amount}</Txt>
              </View>
            </Card>
          );
        })}
      </Part>
    </>
  );
}
