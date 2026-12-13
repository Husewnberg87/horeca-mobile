import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import type { Ingredient, InventoryItem } from '@/api/types';
import { formatQuantity } from '@/lib/format';
import { parseQuantity } from '@/lib/number';
import { compatibleUnits, type Unit } from '@/lib/units';
import { useColors } from '@/theme/useColors';
import { Button, Chips, Field, Icon, SearchField, Sheet, Txt } from '@/ui';
import { errorText } from './errorText';
import { useInventory } from './queries';

type Props = {
  /** Set when changing an ingredient that is already in the recipe. */
  editing?: Ingredient;
  taken: number[];
  onDone: (ingredient: Ingredient) => void;
  onClose: () => void;
};

/** Picks a stock item and how much one serving uses. Mount it only while open. */
export function IngredientSheet({ editing, taken, onDone, onClose }: Props) {
  const c = useColors();
  const { t } = useTranslation();
  const inventory = useInventory();
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<{ inventoryId: number; productName: string } | undefined>(editing);
  const [text, setText] = useState(editing ? String(editing.quantity) : '');
  const [unit, setUnit] = useState<Unit | undefined>(editing?.unit);
  const quantity = parseQuantity(text);
  const items = inventory.data?.filter((i) => i.productName.toLowerCase().includes(search.trim().toLowerCase()));

  const pick = (item: InventoryItem) => {
    setPicked({ inventoryId: item.id, productName: item.productName });
    setUnit(item.unit);
  };

  return (
    <Sheet onClose={onClose}>
      <Txt variant="title">{t(editing ? 'menu.changeIngredient' : 'menu.addIngredient')}</Txt>
      {editing ? (
        <Txt variant="strong">{editing.productName}</Txt>
      ) : (
        <>
          <SearchField label={t('menu.searchStock')} value={search} onChangeText={setSearch} />
          {inventory.isPending && <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />}
          {inventory.error && !inventory.data && <Txt color="outText">{errorText(inventory.error, t)}</Txt>}
          {inventory.data?.length === 0 && <Txt>{t('stock.empty')}</Txt>}
          {/* In its own short box, so the quantity below stays in reach however long the stock list is. */}
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 240 }} contentContainerStyle={{ gap: 8 }}>
            {items?.map((item) => (
              <Choice key={item.id} item={item} taken={taken.includes(item.id)} selected={picked?.inventoryId === item.id} onPress={() => pick(item)} />
            ))}
          </ScrollView>
        </>
      )}
      {picked && unit && (
        <>
          <Field
            label={t('stock.quantity')}
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            error={text !== '' && quantity === null ? t('stock.invalid') : undefined}
          />
          <Chips value={unit} onChange={setUnit} options={compatibleUnits(unit).map((u) => ({ value: u, label: u }))} />
        </>
      )}
      <Button
        title={t(editing ? 'menu.done' : 'menu.add')}
        disabled={!picked || !unit || quantity === null}
        onPress={() => picked && unit && quantity !== null && onDone({ inventoryId: picked.inventoryId, productName: picked.productName, quantity, unit })}
      />
      <Button title={t('common.cancel')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

function Choice({ item, taken, selected, onPress }: { item: InventoryItem; taken: boolean; selected: boolean; onPress: () => void }) {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const detail = taken ? t('menu.added') : t('menu.onHand', { qty: formatQuantity(item.currentQuantity, item.unit, i18n.language) });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.productName}, ${detail}`}
      accessibilityState={{ selected, disabled: taken }}
      disabled={taken}
      onPress={onPress}
      style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1, borderRadius: 14, borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.soft : c.card, opacity: taken ? 0.5 : 1 }}>
      <View style={{ flex: 1 }}>
        <Txt variant="strong">{item.productName}</Txt>
        <Txt variant="small" color="muted">{detail}</Txt>
      </View>
      {selected && <Icon name="check-circle" color={c.primary} />}
    </Pressable>
  );
}
