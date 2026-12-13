import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Loaded } from '@/features/Loaded';
import { Periods, useDayTitle, type Days } from '@/features/periods';
import { useMembers, useSales } from '@/features/queries';
import { Figure } from '@/features/rows';
import { SaleRow } from '@/features/SaleRow';
import { dayKey, formatMoney } from '@/lib/format';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { Header, Screen, Txt } from '@/ui';

export default function SalesHistory() {
  const { t, i18n } = useTranslation();
  const [days, setDays] = useState<Days>('1');
  const sales = useSales(Number(days));
  const members = useMembers();
  const dayTitle = useDayTitle();
  const revenue = useSession((s) => canDo(s.business?.myRole, 'viewRevenue'));

  return (
    <Screen refresh header={<Header title={t('more.history')} fallback="/more" />}>
      <Periods value={days} onChange={setDays} />
      <Loaded query={sales}>
        {(list) => (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Figure label={t('history.count')} value={String(list.length)} />
              {revenue && <Figure label={t('history.revenue')} value={formatMoney(list.reduce((sum, s) => sum + (s.totalAmount ?? 0), 0), i18n.language)} />}
            </View>
            {list.length === 0 && <Txt color="muted">{t('history.empty')}</Txt>}
            {[...list]
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .map((sale, index, sorted) => (
                <Fragment key={sale.id}>
                  {(index === 0 || dayKey(sorted[index - 1].createdAt) !== dayKey(sale.createdAt)) && <Txt variant="heading">{dayTitle(sale.createdAt)}</Txt>}
                  <SaleRow sale={sale} who={members.data?.find((m) => m.userId === sale.soldBy)?.fullName} />
                </Fragment>
              ))}
          </>
        )}
      </Loaded>
    </Screen>
  );
}
