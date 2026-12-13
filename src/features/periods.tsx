import { useTranslation } from 'react-i18next';
import { dayKey } from '@/lib/format';
import { Chips } from '@/ui';

export type Days = '1' | '7' | '30';

/** Today, 7 days or 30 days. */
export function Periods({ value, onChange }: { value: Days; onChange: (value: Days) => void }) {
  const { t } = useTranslation();
  return (
    <Chips
      value={value}
      onChange={onChange}
      options={[{ value: '1', label: t('common.today') }, { value: '7', label: t('stock.days', { count: 7 }) }, { value: '30', label: t('stock.days', { count: 30 }) }]}
    />
  );
}

/** "Sun 13 Dec", and "Sun" alone for under a bar. */
export function useDayName() {
  const { t } = useTranslation();
  return (date: Date) => {
    const short = t(`date.day${date.getDay()}`);
    return { short, long: `${short} ${date.getDate()} ${t(`date.month${date.getMonth()}`)}` };
  };
}

/** "Today", "Yesterday" or the date. */
export function useDayTitle() {
  const { t } = useTranslation();
  return (iso: string) => {
    const key = dayKey(iso);
    return key === 'today' || key === 'yesterday' ? t(`common.${key}`) : key;
  };
}
