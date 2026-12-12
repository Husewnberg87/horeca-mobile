import { router } from 'expo-router';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Alert, NotificationType, StockStatus } from '@/api/types';
import { useAlerts, useInventory, useMarkRead } from '@/features/queries';
import { dayKey, formatQuantity, formatTime } from '@/lib/format';
import { useColors } from '@/theme';
import { Button, Card, Header, Message, QueryState, Row, Screen, StatusPill, Txt } from '@/ui';

const STATUS: Record<NotificationType, StockStatus> = { LOW_STOCK: 'LOW_STOCK', OUT_OF_STOCK: 'OUT_OF_STOCK', STOCK_RESTORED: 'IN_STOCK' };

export default function Alerts() {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const alerts = useAlerts();
  const inventory = useInventory();
  const markRead = useMarkRead();
  const unread = alerts.data?.filter((a) => !a.read).length ?? 0;

  const open = (alert: Alert) => {
    if (!alert.read) markRead.mutate(alert.id);
    router.push(`/stock-item/${alert.inventoryId}`);
  };
  const dayLabel = (key: string) => (key === 'today' || key === 'yesterday' ? t(`common.${key}`) : key);

  return (
    <Screen
      header={<Header title={t('alerts.title')} right={unread > 0 && <Button compact kind="secondary" icon="check-all" title={t('alerts.markAll')} onPress={() => markRead.mutate('all')} />} />}
      onRefresh={alerts.refetch}>
      <QueryState query={alerts} />
      {alerts.data?.length === 0 && <Message icon="bell-outline" title={t('alerts.empty')} />}
      {unread > 0 && <Txt variant="small" color="muted">{t('alerts.unread', { count: unread })}</Txt>}
      {alerts.data?.map((alert, i) => {
        const day = dayKey(alert.createdAt);
        const item = inventory.data?.find((x) => x.id === alert.inventoryId);
        return (
          <Fragment key={alert.id}>
            {(i === 0 || dayKey(alerts.data![i - 1].createdAt) !== day) && <Txt variant="heading">{dayLabel(day)}</Txt>}
            <Card onPress={() => open(alert)} style={!alert.read && { borderColor: c.accent }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row style={{ gap: 8 }}>
                  {!alert.read && <View accessibilityLabel="unread" style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent }} />}
                  <StatusPill status={STATUS[alert.type]} />
                </Row>
                <Txt variant="small" color="muted">{formatTime(alert.createdAt)}</Txt>
              </Row>
              {/* The server writes English text, so titles are rebuilt in the app language. */}
              <Txt bold>{item ? t(`alerts.${alert.type}`, { name: item.productName }) : alert.title}</Txt>
              <Txt variant="small" color="muted">
                {i18n.language === 'az' && item
                  ? t('stock.onHandMin', {
                      qty: formatQuantity(item.currentQuantity, item.unit, 'az'),
                      min: formatQuantity(item.minimumStockThreshold, item.unit, 'az'),
                    })
                  : alert.message}
              </Txt>
            </Card>
          </Fragment>
        );
      })}
    </Screen>
  );
}
