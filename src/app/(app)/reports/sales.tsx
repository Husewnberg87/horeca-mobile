import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { TodaySale } from '@/api/types';
import { Bars } from '@/features/Bars';
import { Loaded } from '@/features/Loaded';
import { Periods, useDayName, type Days } from '@/features/periods';
import { useSales } from '@/features/queries';
import { Figure } from '@/features/rows';
import { formatMoney } from '@/lib/format';
import { Header, Screen, Txt } from '@/ui';

const revenueOf = (sales: TodaySale[]) => sales.reduce((sum, s) => sum + (s.totalAmount ?? 0), 0);

export default function SalesSummary() {
  const { t, i18n } = useTranslation();
  const [days, setDays] = useState<Days>('7');
  const sales = useSales(Number(days));
  const dayName = useDayName();
  const money = (value: number) => formatMoney(value, i18n.language);

  const perDay = (list: TodaySale[]) =>
    Array.from({ length: Number(days) }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (Number(days) - 1 - i));
      const value = revenueOf(list.filter((s) => new Date(s.createdAt).toDateString() === date.toDateString()));
      const name = dayName(date);
      return { key: date.toDateString(), value, short: name.short, label: `${name.long}, ${money(value)}` };
    });

  return (
    <Screen refresh header={<Header title={t('reports.sales')} fallback="/reports" />}>
      <Periods value={days} onChange={setDays} />
      <Loaded query={sales}>
        {(list) => {
          const bars = perDay(list);
          const items = list.reduce((sum, s) => sum + s.items.reduce((n, item) => n + item.quantity, 0), 0);
          return (
            <>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Figure label={t('reports.count')} value={String(list.length)} />
                <Figure label={t('reports.itemsSold')} value={String(items)} />
              </View>
              <View style={{ flexDirection: 'row' }}>
                <Figure label={t('history.revenue')} value={money(revenueOf(list))} />
              </View>
              {list.length === 0 ? (
                <Txt color="muted">{t('history.empty')}</Txt>
              ) : (
                <Bars title={t('reports.daily')} note={t('reports.highest', { amount: money(Math.max(...bars.map((b) => b.value))) })} bars={bars} />
              )}
            </>
          );
        }}
      </Loaded>
    </Screen>
  );
}
