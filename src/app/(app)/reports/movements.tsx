import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';
import type { LoggedMovement, MovementType } from '@/api/types';
import { errorText } from '@/features/errorText';
import { Loaded } from '@/features/Loaded';
import { useDayTitle } from '@/features/periods';
import { useMembers, useMovementLog } from '@/features/queries';
import { Row } from '@/features/rows';
import { formatQuantity, formatTime } from '@/lib/format';
import { Button, Chips, Header, Screen, Txt } from '@/ui';

const TYPES: MovementType[] = ['INITIAL_STOCK', 'PURCHASE', 'SALE', 'WASTE', 'RETURN', 'MANUAL_ADJUSTMENT'];

export default function StockMovements() {
  const { t, i18n } = useTranslation();
  const [type, setType] = useState<MovementType | 'all'>('all');
  const log = useMovementLog(type === 'all' ? undefined : type);
  const members = useMembers();
  const dayTitle = useDayTitle();

  const row = (movement: LoggedMovement) => {
    const up = movement.newQuantity > movement.previousQuantity;
    const amount = `${up ? '+' : '-'}${formatQuantity(Math.abs(movement.quantity), movement.unit, i18n.language)}`;
    const who = members.data?.find((m) => m.userId === movement.createdBy)?.fullName;
    const when = `${dayTitle(movement.createdAt)} ${formatTime(movement.createdAt)}`;
    const kind = t(`movement.${movement.movementType}`);
    return (
      <Row
        key={movement.id}
        label={[movement.productName, kind, amount, who, when].filter(Boolean).join(', ')}
        title={`${movement.productName} · ${kind}`}
        detail={[who, when].filter(Boolean).join(' · ')}
        value={<Txt variant="strong" color={up ? 'inText' : 'text'}>{amount}</Txt>}
      />
    );
  };

  return (
    <Screen refresh header={<Header title={t('reports.movements')} fallback="/reports" />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Chips
          value={type}
          onChange={setType}
          options={[
            { value: 'all', label: t('stock.allTypes'), name: t('stock.filter', { type: t('stock.allTypes') }) },
            ...TYPES.map((value) => ({ value, label: t(`movement.${value}`), name: t('stock.filter', { type: t(`movement.${value}`) }) })),
          ]}
        />
      </ScrollView>
      <Loaded query={log}>
        {({ pages }) => {
          // A change made while reading moves older ones down, onto a page already seen.
          const list = [...new Map(pages.flatMap((p) => p.content).map((m) => [m.id, m])).values()];
          return (
            <>
              {list.length === 0 && <Txt color="muted">{t('stock.noHistory')}</Txt>}
              {list.map(row)}
              {log.error && <Txt color="outText">{errorText(log.error, t)}</Txt>}
              {log.hasNextPage && <Button title={t('reports.more')} kind="secondary" busy={log.isFetchingNextPage} onPress={() => void log.fetchNextPage()} />}
            </>
          );
        }}
      </Loaded>
    </Screen>
  );
}
