import { router } from 'expo-router';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';
import type { Alert } from '@/api/types';
import { alertText } from '@/features/alertText';
import { errorText } from '@/features/errorText';
import { useAlerts, useMarkRead } from '@/features/queries';
import { StatusPill } from '@/features/stockParts';
import { dayKey, formatTime } from '@/lib/format';
import { useColors } from '@/theme/useColors';
import { Button, Header, Screen, Txt } from '@/ui';

const STATUS = { LOW_STOCK: 'LOW_STOCK', OUT_OF_STOCK: 'OUT_OF_STOCK', STOCK_RESTORED: 'IN_STOCK' } as const;

export default function Alerts() {
  const c = useColors();
  const { t } = useTranslation();
  const alerts = useAlerts();
  const markRead = useMarkRead();
  const list = alerts.data ?? [];
  const unread = list.filter((a) => !a.read).length;

  const open = (alert: Alert) => {
    if (!alert.read) markRead.mutate(alert.id);
    router.push({ pathname: '/stock-item/[id]', params: { id: alert.inventoryId } });
  };

  return (
    <Screen refresh
      header={
        <Header
          title={t('alerts.title')}
          fallback="/home"
          right={unread > 0 && <Button kind="secondary" icon="check-all" title={t('alerts.markAll')} busy={markRead.isPending} onPress={() => markRead.mutate('all')} />}
        />
      }>
      {alerts.isPending && <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />}
      {alerts.error && !alerts.data && (
        <>
          <Txt color="outText">{errorText(alerts.error, t)}</Txt>
          <Button title={t('common.retry')} kind="secondary" onPress={() => void alerts.refetch()} />
        </>
      )}
      {markRead.error && <Txt color="outText">{errorText(markRead.error, t)}</Txt>}
      {alerts.data?.length === 0 && <Txt>{t('alerts.empty')}</Txt>}
      {unread > 0 && <Txt variant="small" color="muted">{t('alerts.unread', { count: unread })}</Txt>}
      {list.map((alert, index) => {
        const day = dayKey(alert.createdAt);
        return (
          <Fragment key={alert.id}>
            {(index === 0 || dayKey(list[index - 1].createdAt) !== day) && (
              <Txt variant="heading">{day === 'today' || day === 'yesterday' ? t(`common.${day}`) : day}</Txt>
            )}
            <AlertRow alert={alert} onPress={() => open(alert)} />
          </Fragment>
        );
      })}
    </Screen>
  );
}

function AlertRow({ alert, onPress }: { alert: Alert; onPress: () => void }) {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const { title, body } = alertText(alert, t, i18n.language);
  const time = formatTime(alert.createdAt);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[!alert.read && t('alerts.isUnread'), title, body, time].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 44, gap: 6, padding: 16, borderWidth: 1, borderRadius: 16, borderColor: alert.read ? c.border : c.accent, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {!alert.read && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent }} />}
        <StatusPill status={STATUS[alert.type]} />
        <Txt variant="small" color="muted" style={{ marginLeft: 'auto' }}>{time}</Txt>
      </View>
      <Txt variant="strong">{title}</Txt>
      <Txt variant="small" color="muted">{body}</Txt>
    </Pressable>
  );
}
