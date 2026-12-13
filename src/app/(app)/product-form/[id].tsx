import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ProductForm } from '@/features/ProductForm';
import { ProductGate } from '@/features/ProductGate';
import { Header, Screen } from '@/ui';

/** "/product-form/new" or "/product-form/7". */
export default function ProductFormScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const productId = id === 'new' ? undefined : Number(id);
  return (
    <Screen header={<Header title={t(productId === undefined ? 'products.new' : 'products.editTitle')} fallback="/products" />}>
      <ProductGate>
        {(products, inventory) => (
          <ProductForm
            product={products.find((p) => p.id === productId)}
            products={products}
            tracked={inventory.some((i) => i.productId === productId)}
          />
        )}
      </ProductGate>
    </Screen>
  );
}
