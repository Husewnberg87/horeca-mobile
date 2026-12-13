import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { TodaySale } from '@/api/types';
import { formatMoney, formatTime } from '@/lib/format';
import { Row } from './rows';

/** One sale in a list. Tapping it shows everything about it. */
export function SaleRow({ sale, who }: { sale: TodaySale; who?: string }) {
  const { i18n } = useTranslation();
  const items = sale.items.map((i) => `${i.recipeName} ×${i.quantity}`).join(', ');
  const time = formatTime(sale.createdAt);
  // A sale of something without a price has no amount.
  const amount = sale.totalAmount == null ? '—' : formatMoney(sale.totalAmount, i18n.language);
  return (
    <Row
      label={[items, time, who, amount].filter(Boolean).join(', ')}
      title={items}
      detail={[time, who].filter(Boolean).join(' · ')}
      value={amount}
      onPress={() => router.push({ pathname: '/sale/[id]', params: { id: sale.id } })}
    />
  );
}
