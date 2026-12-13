import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { InventoryItem } from '@/api/types';
import { useColors } from '@/theme/useColors';
import { Icon, Txt } from '@/ui';

const look = {
  IN_STOCK: { bg: 'inBg', text: 'inText', icon: 'check-circle' },
  LOW_STOCK: { bg: 'lowBg', text: 'lowText', icon: 'alert' },
  OUT_OF_STOCK: { bg: 'outBg', text: 'outText', icon: 'alert-circle' },
} as const;

export function StatusPill({ status }: { status: InventoryItem['status'] }) {
  const c = useColors();
  const { t } = useTranslation();
  const { bg, text, icon } = look[status];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: c[bg] }}>
      <Icon name={icon} size={14} color={c[text]} />
      <Txt variant="label" color={text}>{t(`status.${status}`)}</Txt>
    </View>
  );
}

/** Full at twice the minimum. */
export function LevelBar({ item }: { item: InventoryItem }) {
  const c = useColors();
  const full = item.minimumStockThreshold * 2 || item.currentQuantity || 1;
  const share = Math.min(item.currentQuantity / full, 1);
  const color = item.status === 'IN_STOCK' ? c.inText : item.status === 'LOW_STOCK' ? c.accent : c.outText;
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: c.soft, overflow: 'hidden' }}>
      <View style={{ width: `${share * 100}%`, height: 8, backgroundColor: color }} />
    </View>
  );
}
