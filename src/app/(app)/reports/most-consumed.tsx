import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Loaded } from '@/features/Loaded';
import { Periods, type Days } from '@/features/periods';
import { useMostConsumed } from '@/features/queries';
import { Row } from '@/features/rows';
import { formatQuantity } from '@/lib/format';
import { Header, Screen, Txt } from '@/ui';

export default function MostConsumed() {
  const { t, i18n } = useTranslation();
  const [days, setDays] = useState<Days>('7');
  const consumed = useMostConsumed(Number(days));
  return (
    <Screen refresh header={<Header title={t('reports.most')} fallback="/reports" />}>
      <Periods value={days} onChange={setDays} />
      <Loaded query={consumed}>
        {(list) => (
          <View style={{ gap: 8 }}>
            {list.length === 0 && <Txt color="muted">{t('reports.nothingUsed')}</Txt>}
            {/* No bars here: amounts in grams, litres and pieces cannot be compared by length. */}
            {list.map((entry, index) => {
              const name = `${index + 1}. ${entry.productName}`;
              const amount = formatQuantity(entry.totalConsumed, entry.unit, i18n.language);
              return <Row key={entry.inventoryId} label={`${name}, ${amount}`} title={name} value={amount} />;
            })}
          </View>
        )}
      </Loaded>
    </Screen>
  );
}
