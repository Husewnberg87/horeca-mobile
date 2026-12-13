import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';
import type { InventoryItem } from '@/api/types';
import { errorText } from '@/features/errorText';
import { useInventory } from '@/features/queries';
import { LevelBar, StatusPill } from '@/features/stockParts';
import { TopBar } from '@/features/TopBar';
import { formatQuantity } from '@/lib/format';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Chips, Screen, SearchField, Txt } from '@/ui';

type Filter = 'all' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export default function Stock() {
  const c = useColors();
  const { t } = useTranslation();
  const inventory = useInventory();
  const manager = useSession((s) => canDo(s.business?.myRole, 'editCatalogue'));
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const items = inventory.data?.filter(
    (i) => (filter === 'all' || i.status === filter) && i.productName.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <Screen refresh tabs header={<TopBar />}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt variant="title">{t('stock.title')}</Txt>
        {inventory.data && <Txt variant="small" color="muted">{t('common.items', { count: inventory.data.length })}</Txt>}
      </View>
      {manager && <Button title={t('tracking.start')} icon="plus" kind="secondary" onPress={() => router.push('/start-tracking')} />}
      <SearchField label={t('stock.search')} value={search} onChangeText={setSearch} />
      <Chips
        value={filter}
        onChange={setFilter}
        options={[{ value: 'all', label: t('stock.all') }, { value: 'LOW_STOCK', label: t('stock.low') }, { value: 'OUT_OF_STOCK', label: t('stock.out') }]}
      />
      {inventory.isPending && <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />}
      {inventory.error && !inventory.data && (
        <>
          <Txt color="outText">{errorText(inventory.error, t)}</Txt>
          <Button title={t('common.retry')} kind="secondary" onPress={() => void inventory.refetch()} />
        </>
      )}
      {inventory.data?.length === 0 && <Txt>{t('stock.empty')}</Txt>}
      {!!inventory.data?.length && items?.length === 0 && <Txt color="muted">{t('stock.none')}</Txt>}
      {items?.map((item) => <ItemRow key={item.id} item={item} />)}
    </Screen>
  );
}

function ItemRow({ item }: { item: InventoryItem }) {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const quantity = formatQuantity(item.currentQuantity, item.unit, i18n.language);
  const minimum = t('stock.minimum', { qty: formatQuantity(item.minimumStockThreshold, item.unit, i18n.language) });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.productName}, ${t(`status.${item.status}`)}, ${quantity}, ${minimum}`}
      onPress={() => router.push({ pathname: '/stock-item/[id]', params: { id: item.id } })}
      style={({ pressed }) => ({ minHeight: 44, borderWidth: 1, borderRadius: 16, padding: 16, gap: 10, borderColor: c.border, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Txt variant="strong" style={{ flex: 1 }}>{item.productName}</Txt>
        <StatusPill status={item.status} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt variant="heading" color={item.status === 'OUT_OF_STOCK' ? 'outText' : 'text'}>{quantity}</Txt>
        <Txt variant="small" color="muted">{minimum}</Txt>
      </View>
      <LevelBar item={item} />
    </Pressable>
  );
}
