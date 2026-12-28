import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import type { InventoryItem, Movement, MovementType } from '@/api/types';
import { errorText } from '@/features/errorText';
import { Insights } from '@/features/Insights';
import { useInventoryItem, useMembers, useMovements } from '@/features/queries';
import { LevelBar, StatusPill } from '@/features/stockParts';
import { StockSheet, type StockMode } from '@/features/StockSheet';
import { dayKey, formatQuantity, formatTime } from '@/lib/format';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Card, Chips, Header, Screen, Txt } from '@/ui';

const TYPES: MovementType[] = ['INITIAL_STOCK', 'PURCHASE', 'SALE', 'WASTE', 'RETURN', 'MANUAL_ADJUSTMENT'];

export default function StockItem() {
  const params = useLocalSearchParams<{ id: string; action?: string }>();
  const id = Number(params.id);
  const c = useColors();
  const { t } = useTranslation();
  const role = useSession((s) => s.business?.myRole);
  const item = useInventoryItem(id);
  const [mode, setMode] = useState<StockMode | null>(params.action === 'in' ? 'in' : null);
  const data = item.data;

  return (
    <>
      <Screen header={<Header title={data?.productName ?? ''} fallback="/stock" />}>
        {item.isPending && <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />}
        {item.error && !data && (
          <>
            <Txt color="outText">{errorText(item.error, t)}</Txt>
            <Button title={t('common.retry')} kind="secondary" onPress={() => void item.refetch()} />
          </>
        )}
        {data && (
          <>
            <OnHand item={data} />
            <Button title={t('home.stockIn')} icon="archive-outline" onPress={() => setMode('in')} />
            <Button title={t('home.logWaste')} icon="trash-can-outline" kind="secondary" onPress={() => setMode('waste')} />
            {canDo(role, 'adjustStock') && <Button title={t('stock.adjust')} icon="tune" kind="secondary" onPress={() => setMode('adjust')} />}
            {canDo(role, 'changeMinimum') && <Button title={t('stock.setMinimum')} icon="arrow-collapse-down" kind="secondary" onPress={() => setMode('minimum')} />}
            <Insights item={data} />
            <History item={data} />
          </>
        )}
      </Screen>
      {data && mode && <StockSheet item={data} mode={mode} onClose={() => setMode(null)} />}
    </>
  );
}

function OnHand({ item }: { item: InventoryItem }) {
  const { t, i18n } = useTranslation();
  const q = (n: number) => formatQuantity(n, item.unit, i18n.language);
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt color="muted">{t('stock.onHand')}</Txt>
        <StatusPill status={item.status} />
      </View>
      <Txt variant="figure">{q(item.currentQuantity)}</Txt>
      <LevelBar item={item} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Txt variant="small" color="muted">
          {item.currentQuantity < item.minimumStockThreshold ? t('stock.below', { qty: q(item.minimumStockThreshold - item.currentQuantity) }) : ''}
        </Txt>
        <Txt variant="small" color="muted">{t('stock.minimum', { qty: q(item.minimumStockThreshold) })}</Txt>
      </View>
    </Card>
  );
}

function History({ item }: { item: InventoryItem }) {
  const c = useColors();
  const { t } = useTranslation();
  const [days, setDays] = useState<'1' | '7' | '30'>('30');
  const [type, setType] = useState<MovementType | 'all'>('all');
  // The server filters by whole days, so the start is applied again here.
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (Number(days) - 1));
  const movements = useMovements(item.id, start, type === 'all' ? undefined : type);
  const members = useMembers();
  const shown = movements.data?.filter((m) => new Date(m.createdAt) >= start);

  return (
    <>
      <Txt variant="heading">{t('stock.history')}</Txt>
      <Chips
        value={days}
        onChange={setDays}
        options={[{ value: '1', label: t('common.today') }, { value: '7', label: t('stock.days', { count: 7 }) }, { value: '30', label: t('stock.days', { count: 30 }) }]}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Chips
          value={type}
          onChange={setType}
          options={[
            { value: 'all', label: t('stock.allTypes'), name: t('stock.filter', { type: t('stock.allTypes') }) },
            ...TYPES.map((value) => ({ value, label: t(`movement.${value}`), name: t('stock.filter', { type: t(`movement.${value}`) }) })),
          ]}
        />
      </ScrollView>
      {movements.isPending && <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />}
      {movements.error && !movements.data && (
        <>
          <Txt color="outText">{errorText(movements.error, t)}</Txt>
          <Button title={t('common.retry')} kind="secondary" onPress={() => void movements.refetch()} />
        </>
      )}
      {shown?.length === 0 && <Txt color="muted">{t('stock.noHistory')}</Txt>}
      {shown?.map((movement) => (
        <HistoryRow key={movement.id} movement={movement} who={members.data?.find((m) => m.userId === movement.createdBy)?.fullName} />
      ))}
    </>
  );
}

function HistoryRow({ movement, who }: { movement: Movement; who?: string }) {
  const c = useColors();
  const { t, i18n } = useTranslation();
  // The sign comes from what happened to the stock, not from the request.
  const up = movement.newQuantity > movement.previousQuantity;
  const amount = `${up ? '+' : '-'}${formatQuantity(Math.abs(movement.quantity), movement.unit, i18n.language)}`;
  const key = dayKey(movement.createdAt);
  const when = `${key === 'today' || key === 'yesterday' ? t(`common.${key}`) : key} ${formatTime(movement.createdAt)}`;
  const type = t(`movement.${movement.movementType}`);
  return (
    <View
      accessible
      accessibilityLabel={[type, amount, who, when, movement.note].filter(Boolean).join(', ')}
      style={{ flexDirection: 'row', gap: 12, padding: 14, borderWidth: 1, borderRadius: 14, borderColor: c.border, backgroundColor: c.card }}>
      <View style={{ flex: 1 }}>
        <Txt variant="strong">{type}</Txt>
        <Txt variant="small" color="muted">{[who, when].filter(Boolean).join(' · ')}</Txt>
        {!!movement.note && <Txt variant="small" color="muted">{movement.note}</Txt>}
      </View>
      <Txt variant="strong" color={up ? 'inText' : 'text'}>{amount}</Txt>
    </View>
  );
}
