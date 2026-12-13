import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';
import type { Product } from '@/api/types';
import { errorText } from '@/features/errorText';
import { categoriesOf, useProducts } from '@/features/queries';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Chips, Header, Screen, SearchField, Txt } from '@/ui';

export default function Products() {
  const c = useColors();
  const { t } = useTranslation();
  const manager = useSession((s) => canDo(s.business?.myRole, 'editCatalogue'));
  const products = useProducts();
  const [search, setSearch] = useState('');
  // An empty string stands for "All"; a category is never empty.
  const [category, setCategory] = useState('');
  const categories = categoriesOf(products.data);
  const visible = products.data
    ?.filter((p) => (!category || p.category === category) && p.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <Screen refresh header={<Header title={t('products.title')} fallback="/more" />}>
      <SearchField label={t('products.search')} value={search} onChangeText={setSearch} />
      {categories.length > 0 && (
        <Chips value={category} onChange={setCategory} options={[{ value: '', label: t('stock.all') }, ...categories.map((name) => ({ value: name, label: name }))]} />
      )}
      {manager && <Button title={t('products.new')} icon="plus" onPress={() => router.push({ pathname: '/product-form/[id]', params: { id: 'new' } })} />}
      {products.isPending && <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />}
      {products.error && !products.data && (
        <>
          <Txt color="outText">{errorText(products.error, t)}</Txt>
          <Button title={t('common.retry')} kind="secondary" onPress={() => void products.refetch()} />
        </>
      )}
      {products.data?.length === 0 && <Txt>{t('products.empty')}</Txt>}
      {!!products.data?.length && visible?.length === 0 && <Txt color="muted">{t('menu.none')}</Txt>}
      {visible?.map((product) => <Row key={product.id} product={product} />)}
    </Screen>
  );
}

function Row({ product }: { product: Product }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[product.name, product.category, product.baseUnit].filter(Boolean).join(', ')}
      onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.id } })}
      style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flex: 1 }}>
        <Txt variant="strong">{product.name}</Txt>
        {!!product.category && <Txt variant="small" color="muted">{product.category}</Txt>}
      </View>
      <Txt variant="label" color="muted">{product.baseUnit}</Txt>
    </Pressable>
  );
}
