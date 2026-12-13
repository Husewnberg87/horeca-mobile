import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import type { InventoryItem, Product } from '@/api/types';
import { errorText } from '@/features/errorText';
import { ProductGate } from '@/features/ProductGate';
import { useDeleteProduct, useProducts, useSuppliers } from '@/features/queries';
import { StatusPill } from '@/features/stockParts';
import { formatQuantity } from '@/lib/format';
import { leave } from '@/lib/leave';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { Button, Card, Header, Screen, Sheet, Txt } from '@/ui';

export default function ProductScreen() {
  const { t } = useTranslation();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const name = useProducts().data?.find((p) => p.id === id)?.name;
  return (
    <Screen header={<Header title={name ?? t('products.title')} fallback="/products" />}>
      <ProductGate>
        {(products, inventory) => {
          const product = products.find((p) => p.id === id);
          return product && <Details product={product} stock={inventory.find((i) => i.productId === id)} />;
        }}
      </ProductGate>
    </Screen>
  );
}

function Details({ product, stock }: { product: Product; stock?: InventoryItem }) {
  const { t, i18n } = useTranslation();
  const manager = useSession((s) => canDo(s.business?.myRole, 'editCatalogue'));
  const [asking, setAsking] = useState(false);
  const remove = useDeleteProduct(() => leave('/products'));
  const show = (n: number) => formatQuantity(n, product.baseUnit, i18n.language);

  return (
    <>
      <Card>
        <Txt variant="heading">{product.name}</Txt>
        {!!product.category && <Txt color="muted">{product.category}</Txt>}
        <Txt variant="label">{t('products.baseUnitIs', { unit: product.baseUnit })}</Txt>
        {!!product.description && <Txt color="muted">{product.description}</Txt>}
      </Card>
      <Card>
        <Txt variant="label" color="muted">{t('products.stock')}</Txt>
        {stock ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Txt variant="title">{show(stock.currentQuantity)}</Txt>
              <Txt variant="small" color="muted">{t('stock.minimum', { qty: show(stock.minimumStockThreshold) })}</Txt>
            </View>
            <StatusPill status={stock.status} />
          </View>
        ) : (
          <Txt>{t('products.untracked')}</Txt>
        )}
        {!stock && manager && (
          <Button title={t('tracking.start')} onPress={() => router.push({ pathname: '/start-tracking', params: { productId: product.id } })} />
        )}
      </Card>
      <SuppliersOf productId={product.id} />
      {manager && (
        <>
          <Button title={t('products.edit')} icon="pencil-outline" onPress={() => router.push({ pathname: '/product-form/[id]', params: { id: product.id } })} />
          <Button title={t('products.delete')} icon="trash-can-outline" kind="secondary" onPress={() => setAsking(true)} />
        </>
      )}
      {asking && (
        <Sheet onClose={() => setAsking(false)}>
          {stock ? (
            <>
              <Txt variant="title">{t('products.blocked', { name: product.name })}</Txt>
              <Txt color="muted">{t('products.blockedHint')}</Txt>
              <Button title={t('products.ok')} onPress={() => setAsking(false)} />
            </>
          ) : (
            <>
              <Txt variant="title">{t('products.deleteAsk', { name: product.name })}</Txt>
              <Txt color="muted">{t('products.deleteHint')}</Txt>
              {remove.error && <Txt color="outText">{errorText(remove.error, t)}</Txt>}
              <Button title={t('products.deleteConfirm')} busy={remove.isPending} onPress={() => remove.mutate(product.id)} />
              <Button title={t('common.cancel')} kind="secondary" onPress={() => setAsking(false)} />
            </>
          )}
        </Sheet>
      )}
    </>
  );
}

function SuppliersOf({ productId }: { productId: number }) {
  const { t } = useTranslation();
  const theirs = useSuppliers().data?.filter((s) => s.products.some((p) => p.id === productId));
  if (!theirs?.length) return null;
  return (
    <>
      <Txt variant="heading">{t('suppliers.title')}</Txt>
      {theirs.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          accessibilityLabel={[s.name, s.contactPerson].filter(Boolean).join(', ')}
          onPress={() => router.push({ pathname: '/supplier/[id]', params: { id: s.id } })}>
          <Card>
            <Txt variant="strong">{s.name}</Txt>
            {!!s.contactPerson && <Txt variant="small" color="muted">{s.contactPerson}</Txt>}
          </Card>
        </Pressable>
      ))}
    </>
  );
}
