import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import type { Supplier } from '@/api/types';
import { errorText } from '@/features/errorText';
import { LinkSheet } from '@/features/LinkSheet';
import { Loaded } from '@/features/Loaded';
import { useProducts, useSupplierLink, useSuppliers } from '@/features/queries';
import { productCount } from '@/features/supplierText';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Card, Header, Screen, TextLink, Txt } from '@/ui';

export default function SupplierScreen() {
  const { t } = useTranslation();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const manager = useSession((s) => canDo(s.business?.myRole, 'editCatalogue'));
  const suppliers = useSuppliers();
  const name = suppliers.data?.find((s) => s.id === id)?.name;
  return (
    <Screen
      header={
        <Header
          title={name ?? t('suppliers.title')}
          fallback="/suppliers"
          right={manager && name ? <TextLink action={t('products.edit')} icon="pencil-outline" onPress={() => router.push({ pathname: '/supplier-form/[id]', params: { id } })} /> : undefined}
        />
      }>
      <Loaded query={suppliers}>
        {(all) => {
          const supplier = all.find((s) => s.id === id);
          return supplier && <Details supplier={supplier} manager={manager} />;
        }}
      </Loaded>
    </Screen>
  );
}

function Details({ supplier, manager }: { supplier: Supplier; manager: boolean }) {
  const c = useColors();
  const { t } = useTranslation();
  const products = useProducts();
  const link = useSupplierLink(supplier.id);
  const [linking, setLinking] = useState(false);
  const [openFailed, setOpenFailed] = useState(false);

  const digits = supplier.phone?.replace(/[^\d+]/g, '');
  const open = (url: string) => {
    setOpenFailed(false);
    Linking.openURL(url).catch(() => setOpenFailed(true));
  };
  const info = [
    ['suppliers.phone', supplier.phone],
    ['suppliers.email', supplier.email],
    ['suppliers.address', supplier.address],
    ['suppliers.notes', supplier.notes],
  ].filter(([, value]) => value) as [string, string][];

  return (
    <>
      {!!supplier.contactPerson && <Txt color="muted">{t('suppliers.contact', { name: supplier.contactPerson })}</Txt>}
      {!!digits && <Button title={t('suppliers.call')} icon="phone-outline" onPress={() => open(`tel:${digits}`)} />}
      {!!supplier.email && <Button title={t('suppliers.write')} icon="email-outline" kind="secondary" onPress={() => open(`mailto:${supplier.email}`)} />}
      {openFailed && <Txt color="outText">{t('suppliers.cannotOpen')}</Txt>}
      {info.length > 0 && (
        <Card>
          {info.map(([label, value]) => (
            <View key={label}>
              <Txt variant="label" color="muted">{t(label)}</Txt>
              <Txt>{value}</Txt>
            </View>
          ))}
        </Card>
      )}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt variant="heading">{t('suppliers.linked')}</Txt>
        <Txt variant="small" color="muted">{productCount(t, supplier.products.length)}</Txt>
      </View>
      {supplier.products.length === 0 && <Txt color="muted">{t('suppliers.noLinks')}</Txt>}
      {supplier.products.map((linked) => {
        const product = products.data?.find((p) => p.id === linked.id);
        return (
          <View key={linked.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card }}>
            <View style={{ flex: 1 }}>
              <Txt variant="strong">{linked.name}</Txt>
              {!!product && <Txt variant="small" color="muted">{[product.category, product.baseUnit].filter(Boolean).join(' · ')}</Txt>}
            </View>
            {manager && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t('suppliers.unlink')} ${linked.name}`}
                disabled={link.isPending}
                onPress={() => link.mutate({ productId: linked.id, linked: false })}
                style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', backgroundColor: c.soft }}>
                <Txt variant="label" color="muted">{t('suppliers.unlink')}</Txt>
              </Pressable>
            )}
          </View>
        );
      })}
      {link.error && <Txt color="outText">{errorText(link.error, t)}</Txt>}
      {manager && <Button title={t('suppliers.link')} icon="link-variant" kind="secondary" onPress={() => setLinking(true)} />}
      {linking && (
        <LinkSheet
          supplier={supplier}
          onClose={() => setLinking(false)}
          onLink={(productId) => {
            setLinking(false);
            link.mutate({ productId, linked: true });
          }}
        />
      )}
    </>
  );
}
