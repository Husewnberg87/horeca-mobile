import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { InventoryItem } from '@/api/types';
import { Bars } from '@/features/Bars';
import { Loaded } from '@/features/Loaded';
import { Periods, useDayName, type Days } from '@/features/periods';
import { serverDays, useConsumption, useInventory } from '@/features/queries';
import { Figure, Row } from '@/features/rows';
import { formatQuantity } from '@/lib/format';
import { Header, Screen, Sheet, Txt } from '@/ui';

export default function IngredientConsumption() {
  const { t } = useTranslation();
  const inventory = useInventory();
  return (
    <Screen refresh header={<Header title={t('reports.consumption')} fallback="/reports" />}>
      <Loaded query={inventory}>
        {(items) => (items.length === 0 ? <Txt color="muted">{t('stock.empty')}</Txt> : <Used items={items} />)}
      </Loaded>
    </Screen>
  );
}

function Used({ items }: { items: InventoryItem[] }) {
  const { t, i18n } = useTranslation();
  const [chosen, setChosen] = useState<number>();
  const [picking, setPicking] = useState(false);
  const [days, setDays] = useState<Days>('7');
  const item = items.find((i) => i.id === chosen) ?? items[0];
  const used = useConsumption(item.id, Number(days));
  const dayName = useDayName();

  return (
    <>
      <Row label={`${t('reports.ingredient')}, ${item.productName}`} title={item.productName} detail={t('reports.ingredient')} onPress={() => setPicking(true)} />
      <Periods value={days} onChange={setDays} />
      <Loaded query={used}>
        {(data) => {
          const show = (n: number) => formatQuantity(n, data.unit, i18n.language);
          if (data.totalConsumed === 0) return <Txt color="muted">{t('reports.nothingUsed')}</Txt>;
          // The server leaves out days on which nothing was used.
          const bars = serverDays(Number(days)).map((day) => {
            const value = data.daily.find((d) => d.date === day)?.consumed ?? 0;
            const [year, month, date] = day.split('-').map(Number);
            const name = dayName(new Date(year, month - 1, date));
            return { key: day, value, short: name.short, label: `${name.long}, ${show(value)}` };
          });
          return (
            <>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Figure label={t('reports.totalUsed')} value={show(data.totalConsumed)} />
                <Figure label={t('reports.average')} value={show(Math.round((data.totalConsumed / Number(days)) * 100) / 100)} />
              </View>
              <Bars title={t('reports.dailyUse')} note={t('reports.highest', { amount: show(Math.max(...bars.map((b) => b.value))) })} bars={bars} />
            </>
          );
        }}
      </Loaded>
      {picking && (
        <Sheet onClose={() => setPicking(false)}>
          <Txt variant="title">{t('reports.ingredient')}</Txt>
          {items.map((option) => (
            <Row key={option.id} label={option.productName} title={option.productName} onPress={() => { setChosen(option.id); setPicking(false); }} />
          ))}
        </Sheet>
      )}
    </>
  );
}
