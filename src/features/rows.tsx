import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useColors } from '@/theme/useColors';
import { Icon, Txt, type IconName } from '@/ui';

/** A name with a line under it and a value on the right, read out as one thing. */
export function Row({ label, title, detail, value, onPress }: { label: string; title: string; detail?: string; value?: ReactNode; onPress?: () => void }) {
  const c = useColors();
  const look = { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1, borderRadius: 14, borderColor: c.border, backgroundColor: c.card } as const;
  const content = (
    <>
      <View style={{ flex: 1 }}>
        <Txt variant="strong">{title}</Txt>
        {!!detail && <Txt variant="small" color="muted">{detail}</Txt>}
      </View>
      {typeof value === 'string' ? <Txt variant="strong">{value}</Txt> : value}
    </>
  );
  if (!onPress) return <View accessible accessibilityLabel={label} style={look}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [look, pressed && { opacity: 0.8 }]}>
      {content}
    </Pressable>
  );
}

/** One figure with its name, several of which sit side by side. */
export function Figure({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={{ flex: 1, gap: 4, padding: 12, borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card }}>
      <Txt variant="small" color="muted">{label}</Txt>
      <Txt variant="heading">{value}</Txt>
    </View>
  );
}

/** A row that opens another screen. */
export function Entry({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 })}>
      <Icon name={icon} color={c.primary} />
      <Txt variant="strong" style={{ flex: 1 }}>{label}</Txt>
      <Icon name="chevron-right" color={c.muted} />
    </Pressable>
  );
}
