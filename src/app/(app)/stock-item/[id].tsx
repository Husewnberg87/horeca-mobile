import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useInventoryItem, useMembers, useMovements, useRefreshBusiness } from '@/features/queries';
import { StockSheet, type StockMode } from '@/features/StockSheet';
import { dayKey, formatQuantity, formatTime } from '@/lib/format';
import { Button, Card, Header, LevelBar, QueryState, Row, Screen, StatusPill, Txt } from '@/ui';

export default function StockItem() {
  const params = useLocalSearchParams<{ id: string; action?: string }>();
  const { t, i18n } = useTranslation();
  const item = useInventoryItem(Number(params.id));
  const movements = useMovements(Number(params.id));
  const members = useMembers();
  const refresh = useRefreshBusiness();
  const [mode, setMode] = useState<StockMode | null>(params.action === 'in' ? 'in' : null);
  const data = item.data;
  const q = (n: number) => formatQuantity(n, data!.unit, i18n.language);
  const day = (iso: string) => {
    const key = dayKey(iso);
    return key === 'today' || key === 'yesterday' ? t(`common.${key}`) : key;
  };

  return (
    <Screen header={<Header title={data?.productName ?? ''} subtitle={data?.category} />} onRefresh={refresh}>
      <QueryState query={item} />
      {data && (
        <>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt color="muted">{t('stock.onHand')}</Txt>
              <StatusPill status={data.status} />
            </Row>
            <Txt variant="figure">{q(data.currentQuantity)}</Txt>
            <LevelBar quantity={data.currentQuantity} minimum={data.minimumStockThreshold} status={data.status} />
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt variant="small" color="muted">
                {data.currentQuantity < data.minimumStockThreshold ? t('stock.below', { qty: q(data.minimumStockThreshold - data.currentQuantity) }) : ''}
              </Txt>
              <Txt variant="small" color="muted">{t('stock.minimum', { qty: q(data.minimumStockThreshold) })}</Txt>
            </Row>
          </Card>
          <Row>
            <Button title={t('home.stockIn')} icon="archive-outline" onPress={() => setMode('in')} style={{ flex: 1 }} />
            <Button title={t('home.logWaste')} icon="trash-can-outline" kind="secondary" onPress={() => setMode('waste')} style={{ flex: 1 }} />
          </Row>
          <Txt variant="heading">{t('stock.history')}</Txt>
          <QueryState query={movements} />
          {movements.data?.length === 0 && <Txt color="muted">{t('stock.noHistory')}</Txt>}
          {movements.data?.map((m) => {
            // Quantities are signed by what happened to the stock, not by the request.
            const up = m.newQuantity > m.previousQuantity;
            const who = members.data?.find((u) => u.userId === m.createdBy)?.fullName;
            return (
              <Card key={m.id}>
                <Row>
                  <View style={{ flex: 1 }}>
                    <Txt bold>{t(`movement.${m.movementType}`)}</Txt>
                    <Txt variant="small" color="muted">{[who, `${day(m.createdAt)}, ${formatTime(m.createdAt)}`].filter(Boolean).join(' · ')}</Txt>
                    {m.note && <Txt variant="small" color="muted">{m.note}</Txt>}
                  </View>
                  <Txt bold color={up ? 'inText' : 'text'}>{`${up ? '+' : '-'}${formatQuantity(Math.abs(m.quantity), m.unit, i18n.language)}`}</Txt>
                </Row>
              </Card>
            );
          })}
          {mode && <StockSheet item={data} mode={mode} onClose={() => setMode(null)} />}
        </>
      )}
    </Screen>
  );
}
