import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import type { Supplier } from '@/api/types';
import { useColors } from '@/theme/useColors';
import { Button, Icon, SearchField, Sheet, Txt } from '@/ui';
import { Loaded } from './Loaded';
import { useProducts } from './queries';

/** Picks one of the products this supplier does not have yet. */
export function LinkSheet({ supplier, onClose, onLink }: { supplier: Supplier; onClose: () => void; onLink: (productId: number) => void }) {
  const c = useColors();
  const { t } = useTranslation();
  const products = useProducts();
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<number>();

  return (
    <Sheet onClose={onClose}>
      <Txt variant="title">{t('suppliers.link')}</Txt>
      <SearchField label={t('products.search')} value={search} onChangeText={setSearch} />
      <Loaded query={products}>
        {(all) => {
          const free = all.filter((p) => !supplier.products.some((linked) => linked.id === p.id));
          const visible = free.filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
          if (visible.length === 0) return <Txt color="muted">{t(free.length === 0 ? 'suppliers.allLinked' : 'menu.none')}</Txt>;
          return (
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 240 }} contentContainerStyle={{ gap: 8 }}>
              {visible.map((p) => {
                const selected = p.id === chosen;
                return (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    accessibilityLabel={p.name}
                    accessibilityState={{ selected }}
                    onPress={() => setChosen(p.id)}
                    style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1, borderRadius: 14, borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.soft : c.card }}>
                    <View style={{ flex: 1 }}>
                      <Txt variant="strong">{p.name}</Txt>
                      <Txt variant="small" color="muted">{[p.category, p.baseUnit].filter(Boolean).join(' · ')}</Txt>
                    </View>
                    {selected && <Icon name="check-circle" color={c.primary} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          );
        }}
      </Loaded>
      <Button title={t('suppliers.linkConfirm')} disabled={chosen === undefined} onPress={() => chosen !== undefined && onLink(chosen)} />
      <Button title={t('common.cancel')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}
