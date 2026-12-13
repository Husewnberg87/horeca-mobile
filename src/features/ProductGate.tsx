import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';
import type { InventoryItem, Product } from '@/api/types';
import { useColors } from '@/theme/useColors';
import { Button, Txt } from '@/ui';
import { errorText } from './errorText';
import { useInventory, useProducts } from './queries';

/** Waits for the products and the tracked stock, which these screens need together. */
export function ProductGate({ children }: { children: (products: Product[], inventory: InventoryItem[]) => ReactNode }) {
  const c = useColors();
  const { t } = useTranslation();
  const products = useProducts();
  const inventory = useInventory();
  if (products.data && inventory.data) return children(products.data, inventory.data);
  const error = products.error ?? inventory.error;
  if (!error) return <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />;
  return (
    <>
      <Txt color="outText">{errorText(error, t)}</Txt>
      <Button title={t('common.retry')} kind="secondary" onPress={() => void Promise.all([products.refetch(), inventory.refetch()])} />
    </>
  );
}
