import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useInventory } from '@/features/queries';
import { TopBar } from '@/features/TopBar';
import { formatQuantity } from '@/lib/format';
import { Card, Chips, Field, LevelBar, Message, QueryState, Row, Screen, StatusPill, Txt } from '@/ui';

export default function Stock() {
  const { t, i18n } = useTranslation();
  const inventory = useInventory();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'LOW_STOCK' | 'OUT_OF_STOCK'>('all');
  const items = inventory.data?.filter(
    (i) => (filter === 'all' || i.status === filter) && i.productName.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const q = formatQuantity;

  return (
    <Screen header={<TopBar />} onRefresh={inventory.refetch}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt variant="title">{t('stock.title')}</Txt>
        {inventory.data && <Txt variant="small" color="muted">{t('common.items', { count: inventory.data.length })}</Txt>}
      </Row>
      <Field placeholder={t('stock.search')} value={search} onChangeText={setSearch} />
      <Chips
        value={filter}
        onChange={setFilter}
        options={[{ value: 'all', label: t('stock.all') }, { value: 'LOW_STOCK', label: t('stock.low') }, { value: 'OUT_OF_STOCK', label: t('stock.out') }]}
      />
      <QueryState query={inventory} />
      {inventory.data?.length === 0 && <Message icon="archive-outline" title={t('stock.empty')} />}
      {!!inventory.data?.length && items?.length === 0 && <Txt color="muted">{t('stock.none')}</Txt>}
      {items?.map((item) => (
        <Card key={item.id} onPress={() => router.push(`/stock-item/${item.id}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Txt bold>{item.productName}</Txt>
              {item.category && <Txt variant="small" color="muted">{item.category}</Txt>}
            </View>
            <StatusPill status={item.status} />
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="heading" color={item.status === 'OUT_OF_STOCK' ? 'outText' : 'text'}>{q(item.currentQuantity, item.unit, i18n.language)}</Txt>
            <Txt variant="small" color="muted">{t('stock.minimum', { qty: q(item.minimumStockThreshold, item.unit, i18n.language) })}</Txt>
          </Row>
          <LevelBar quantity={item.currentQuantity} minimum={item.minimumStockThreshold} status={item.status} />
        </Card>
      ))}
    </Screen>
  );
}
