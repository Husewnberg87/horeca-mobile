import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import type { Supplier } from '@/api/types';
import { Loaded } from '@/features/Loaded';
import { useSuppliers } from '@/features/queries';
import { productCount } from '@/features/supplierText';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Header, Icon, Screen, SearchField, Txt } from '@/ui';

export default function Suppliers() {
  const { t } = useTranslation();
  const manager = useSession((s) => canDo(s.business?.myRole, 'editCatalogue'));
  const suppliers = useSuppliers();
  const [search, setSearch] = useState('');

  return (
    <Screen refresh header={<Header title={t('suppliers.title')} fallback="/more" />}>
      <SearchField label={t('suppliers.search')} value={search} onChangeText={setSearch} />
      {manager && <Button title={t('suppliers.new')} icon="plus" onPress={() => router.push({ pathname: '/supplier-form/[id]', params: { id: 'new' } })} />}
      <Loaded query={suppliers}>
        {(all) => {
          const wanted = search.trim().toLowerCase();
          const visible = all
            .filter((s) => `${s.name} ${s.contactPerson ?? ''}`.toLowerCase().includes(wanted))
            .sort((a, b) => a.name.localeCompare(b.name));
          if (all.length === 0) return <Txt>{t('suppliers.empty')}</Txt>;
          if (visible.length === 0) return <Txt color="muted">{t('menu.none')}</Txt>;
          return visible.map((supplier) => <Row key={supplier.id} supplier={supplier} />);
        }}
      </Loaded>
    </Screen>
  );
}

function Row({ supplier }: { supplier: Supplier }) {
  const c = useColors();
  const { t } = useTranslation();
  const count = productCount(t, supplier.products.length);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[supplier.name, supplier.contactPerson, count].filter(Boolean).join(', ')}
      onPress={() => router.push({ pathname: '/supplier/[id]', params: { id: supplier.id } })}
      style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flex: 1 }}>
        <Txt variant="strong">{supplier.name}</Txt>
        {!!supplier.contactPerson && <Txt variant="small" color="muted">{supplier.contactPerson}</Txt>}
      </View>
      <Txt variant="small" color="muted">{count}</Txt>
      <Icon name="chevron-right" color={c.muted} />
    </Pressable>
  );
}
