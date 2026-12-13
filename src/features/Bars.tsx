import { View } from 'react-native';
import { useColors } from '@/theme/useColors';
import { Card, Txt } from '@/ui';

export interface Bar { key: string; label: string; value: number; short: string }

/** One bar for each day, the highest one filling the height. Names fit under them only for a week or less. */
export function Bars({ title, note, bars }: { title: string; note: string; bars: Bar[] }) {
  const c = useColors();
  const highest = Math.max(...bars.map((b) => b.value), 0);
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Txt variant="strong">{title}</Txt>
        <Txt variant="small" color="muted">{note}</Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: bars.length > 7 ? 2 : 8 }}>
        {bars.map((bar) => (
          <View key={bar.key} accessible accessibilityLabel={bar.label} style={{ flex: 1, gap: 4, alignItems: 'center' }}>
            <View style={{ height: 120, alignSelf: 'stretch', justifyContent: 'flex-end', borderRadius: 6, backgroundColor: c.bg }}>
              <View style={{ height: highest ? (bar.value / highest) * 120 : 0, borderRadius: 6, backgroundColor: c.primary }} />
            </View>
            {bars.length <= 7 && <Txt variant="small" color="muted">{bar.short}</Txt>}
          </View>
        ))}
      </View>
    </Card>
  );
}
