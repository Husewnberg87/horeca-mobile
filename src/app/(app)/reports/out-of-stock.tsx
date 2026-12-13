import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Loaded } from '@/features/Loaded';
import { useOutOfStock } from '@/features/queries';
import { Row } from '@/features/rows';
import { StatusPill } from '@/features/stockParts';
import { formatQuantity } from '@/lib/format';
import { Button, Header, Screen, Txt } from '@/ui';

export default function OutOfStock() {
  const { t, i18n } = useTranslation();
  const out = useOutOfStock();
  return (
    <Screen refresh header={<Header title={t('reports.out')} fallback="/reports" />}>
      <Loaded query={out}>
        {(items) => (
          <>
            {items.length === 0 && <Txt color="muted">{t('reports.nothingOut')}</Txt>}
            {items.map((item) => {
              const minimum = formatQuantity(item.minimumStockThreshold, item.unit, i18n.language);
              return (
                <View key={item.id} style={{ gap: 8 }}>
                  <Row
                    label={`${item.productName}, ${t('reports.minimum', { qty: minimum })}`}
                    title={item.productName}
                    detail={t('stock.minimum', { qty: minimum })}
                    value={<StatusPill status={item.status} />}
                  />
                  <Button
                    title={t('home.stockIn')}
                    label={`${t('home.stockIn')}, ${item.productName}`}
                    icon="archive-outline"
                    kind="secondary"
                    onPress={() => router.push({ pathname: '/stock-item/[id]', params: { id: item.id, action: 'in' } })}
                  />
                </View>
              );
            })}
          </>
        )}
      </Loaded>
    </Screen>
  );
}
