import { onlineManager, useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';
import { aiUrl, fetchInsights, type Insights as Answer } from '@/api/insights';
import type { InventoryItem } from '@/api/types';
import { Bars } from '@/features/Bars';
import { useDayName } from '@/features/periods';
import { formatQuantity } from '@/lib/format';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Card, Txt } from '@/ui';

/** Nothing at all when the build has no AI service. */
export function Insights({ item }: { item: InventoryItem }) {
  return aiUrl() ? <Forecast item={item} /> : null;
}

function Forecast({ item }: { item: InventoryItem }) {
  const c = useColors();
  const { t } = useTranslation();
  const business = useSession((s) => s.business?.id);
  const online = useSyncExternalStore((change) => onlineManager.subscribe(change), () => onlineManager.isOnline());
  // Under the business's id, so a sale or stock change asks for it again along with everything else.
  const insights = useQuery({
    queryKey: [business, 'insights', item.id],
    queryFn: () => fetchInsights(business!, item.id),
    enabled: business !== undefined,
    // Trying again by itself would double a minute-long wait.
    retry: false,
  });

  return (
    <>
      <Txt variant="heading">{t('insights.title')}</Txt>
      {insights.data ? (
        <>
          {!online && <Txt color="muted">{t('insights.stale')}</Txt>}
          <Figures item={item} data={insights.data} />
        </>
      ) : !online ? (
        <Txt color="muted">{t('insights.offline')}</Txt>
      ) : insights.isFetching ? (
        <ActivityIndicator color={c.primary} accessibilityLabel={t('insights.loading')} />
      ) : (
        <>
          <Txt color="muted">{t('insights.unavailable')}</Txt>
          <Button title={t('common.retry')} kind="secondary" onPress={() => void insights.refetch()} />
        </>
      )}
    </>
  );
}

/** Never less than the service asked for. Grams, millilitres and pieces are bought whole. */
const toBuy = (quantity: number, unit: InventoryItem['unit']) => {
  const steps = unit === 'kg' || unit === 'L' ? 100 : 1;
  return Math.ceil(quantity * steps - 1e-9) / steps;
};

function Figures({ item, data }: { item: InventoryItem; data: Answer }) {
  const { t, i18n } = useTranslation();
  const role = useSession((s) => s.business?.myRole);
  const dayName = useDayName();

  if (data.method === 'none') {
    return <Txt color="muted">{t('insights.learning', { days: data.history_days })}</Txt>;
  }

  const show = (n: number) => formatQuantity(Math.round(n * 10) / 10, item.unit, i18n.language);
  const ahead = data.daily_forecast.length;
  const used = data.daily_forecast.some((d) => d.quantity > 0);
  const number = (n: number) => String(Math.round(n * 10) / 10).replace('.', i18n.language === 'az' ? ',' : '.');
  const lasts =
    item.currentQuantity <= 0 ? t('insights.empty')
    : data.days_left !== null ? t('insights.lasts', { days: number(data.days_left) })
    : used ? t('insights.lastsLonger', { days: ahead })
    : t('insights.noUse', { days: ahead });
  // A week, so that each day fits its name under the bar.
  const bars = data.daily_forecast.slice(0, 7).map(({ date, quantity }) => {
    const [year, month, day] = date.split('-').map(Number);
    const name = dayName(new Date(year, month - 1, day));
    return { key: date, value: quantity, short: name.short, label: `${name.long}, ${show(quantity)}` };
  });
  const unusual = data.unusual_use;

  return (
    <>
      <Card>
        <Txt variant="strong">{lasts}</Txt>
        {unusual?.is_unusual && (
          <Txt color="outText">
            {unusual.percent === null ? t('insights.unusual') : t('insights.unusualBy', { percent: Math.round(unusual.percent) })}
          </Txt>
        )}
        {canDo(role, 'viewSuggestions') && data.suggested_purchase !== null && (
          <Txt>
            {data.suggested_purchase > 0
              ? t('insights.buy', { qty: formatQuantity(toBuy(data.suggested_purchase, item.unit), item.unit, i18n.language) })
              : t('insights.buyNothing')}
          </Txt>
        )}
        <Txt variant="small" color="muted">{t('insights.basedOn', { days: data.history_days })}</Txt>
      </Card>
      {used && <Bars title={t('insights.expected')} note={t('reports.highest', { amount: show(Math.max(...bars.map((b) => b.value))) })} bars={bars} />}
    </>
  );
}
