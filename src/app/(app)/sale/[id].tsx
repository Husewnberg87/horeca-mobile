import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Loaded } from '@/features/Loaded';
import { useDayTitle } from '@/features/periods';
import { useMembers, useSale } from '@/features/queries';
import { Row } from '@/features/rows';
import { formatMoney, formatQuantity, formatTime } from '@/lib/format';
import { Header, Screen, Txt } from '@/ui';

export default function SaleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const sale = useSale(Number(id));
  const members = useMembers();
  const dayTitle = useDayTitle();
  const money = (value?: number | null) => (value == null ? '—' : formatMoney(value, i18n.language));

  return (
    <Screen header={<Header title={t('history.sale')} fallback="/home" />}>
      <Loaded query={sale}>
        {(data) => {
          const who = members.data?.find((m) => m.userId === data.soldBy)?.fullName;
          const when = `${dayTitle(data.createdAt)} ${formatTime(data.createdAt)}`;
          const by = who ? t('history.soldBy', { name: who }) : when;
          return (
            <>
              <Row label={who ? `${by}, ${when}` : when} title={by} detail={who ? when : undefined} />
              <Txt variant="heading">{t('history.items')}</Txt>
              {data.items.map((item) => {
                const each = `${item.quantity} × ${money(item.unitPrice)}`;
                return <Row key={item.id} label={`${item.recipeName}, ${each}, ${money(item.lineTotal)}`} title={item.recipeName} detail={each} value={money(item.lineTotal)} />;
              })}
              <Row label={`${t('sell.total')}, ${money(data.totalAmount)}`} title={t('sell.total')} value={money(data.totalAmount)} />
              {!!data.note && (
                <>
                  <Txt variant="heading">{t('stock.note')}</Txt>
                  <Txt>{data.note}</Txt>
                </>
              )}
              {data.deductions.length > 0 && <Txt variant="heading">{t('history.used')}</Txt>}
              {data.deductions.map((d) => {
                const amount = `-${formatQuantity(d.deducted, d.unit, i18n.language)}`;
                return <Row key={d.inventoryId} label={`${d.productName}, ${amount}`} title={d.productName} value={amount} />;
              })}
            </>
          );
        }}
      </Loaded>
    </Screen>
  );
}
