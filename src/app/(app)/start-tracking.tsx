import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ProductGate } from '@/features/ProductGate';
import { TrackingForm } from '@/features/TrackingForm';
import { Header, Screen } from '@/ui';

export default function StartTracking() {
  const { t } = useTranslation();
  const { productId } = useLocalSearchParams<{ productId?: string }>();
  return (
    <Screen header={<Header title={t('tracking.title')} fallback="/stock" />}>
      <ProductGate>
        {(products, inventory) => (
          <TrackingForm
            initial={productId ? Number(productId) : undefined}
            products={products.filter((p) => !inventory.some((i) => i.productId === p.id))}
          />
        )}
      </ProductGate>
    </Screen>
  );
}
