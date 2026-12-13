import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView } from 'react-native';
import { ApiError } from '@/api/client';
import type { Product } from '@/api/types';
import { leave } from '@/lib/leave';
import { parseMinimum } from '@/lib/number';
import { compatibleUnits, type Unit } from '@/lib/units';
import { useColors } from '@/theme/useColors';
import { Button, Chips, Field, Icon, Txt } from '@/ui';
import { errorText } from './errorText';
import { useStartTracking } from './queries';

/** `products` are the ones not tracked yet. */
export function TrackingForm({ products, initial }: { products: Product[]; initial?: number }) {
  const c = useColors();
  const { t } = useTranslation();
  const [productId, setProductId] = useState(initial);
  const [chosenUnit, setUnit] = useState<Unit>();
  const [quantity, setQuantity] = useState('');
  const [minimum, setMinimum] = useState('');
  const [tried, setTried] = useState(false);
  // The busy button reacts a moment late; this stops a fast double tap from saving twice.
  const sending = useRef(false);
  const save = useStartTracking(() => leave('/stock'));

  const product = products.find((p) => p.id === productId);
  const unit = chosenUnit ?? product?.baseUnit;
  const start = parseMinimum(quantity);
  const low = parseMinimum(minimum);

  const submit = () => {
    setTried(true);
    if (!product || !unit || start === null || low === null || sending.current) return;
    sending.current = true;
    save.mutate(
      { productId: product.id, initialQuantity: start, minimumStockThreshold: low, unit },
      { onSettled: () => (sending.current = false) },
    );
  };

  if (products.length === 0) {
    return (
      <>
        <Txt>{t('tracking.none')}</Txt>
        <Button title={t('products.new')} icon="plus" onPress={() => router.push({ pathname: '/product-form/[id]', params: { id: 'new' } })} />
      </>
    );
  }

  return (
    <>
      <Txt variant="label">{t('tracking.product')}</Txt>
      {/* In its own short box, so the amounts stay in reach however many products there are. */}
      <ScrollView nestedScrollEnabled style={{ maxHeight: 240 }} contentContainerStyle={{ gap: 8 }}>
        {products.map((p) => {
          const selected = p.id === productId;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={p.name}
              accessibilityState={{ selected }}
              onPress={() => {
                setProductId(p.id);
                setUnit(undefined);
              }}
              style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1, borderRadius: 14, borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.soft : c.card }}>
              <Txt variant="strong" style={{ flex: 1 }}>{p.name}</Txt>
              {selected && <Icon name="check-circle" color={c.primary} />}
            </Pressable>
          );
        })}
      </ScrollView>
      {tried && !product && <Txt variant="small" color="outText">{t('tracking.productRequired')}</Txt>}
      <Field
        label={t('tracking.quantity')}
        value={quantity}
        onChangeText={setQuantity}
        keyboardType="decimal-pad"
        error={tried && start === null ? t('stock.invalidMinimum') : undefined}
      />
      {product && unit && <Chips value={unit} onChange={setUnit} options={compatibleUnits(product.baseUnit).map((u) => ({ value: u, label: u }))} />}
      <Field
        label={t('tracking.minimum')}
        value={minimum}
        onChangeText={setMinimum}
        keyboardType="decimal-pad"
        hint={t('tracking.minimumHint')}
        error={tried && low === null ? t('stock.invalidMinimum') : undefined}
      />
      {save.error && (
        <Txt color="outText">{save.error instanceof ApiError && save.error.status === 409 ? t('tracking.already') : errorText(save.error, t)}</Txt>
      )}
      <Button title={t('tracking.start')} onPress={submit} busy={save.isPending} />
    </>
  );
}
