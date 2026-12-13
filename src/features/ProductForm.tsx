import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/api/client';
import type { Product } from '@/api/types';
import { leave } from '@/lib/leave';
import { UNIT_LIST, type Unit } from '@/lib/units';
import { Button, Chips, Field, Txt } from '@/ui';
import { errorText } from './errorText';
import { categoriesOf, useSaveProduct } from './queries';

/** A new product, or `product` to change. */
export function ProductForm({ product, products, tracked }: { product?: Product; products: Product[]; tracked: boolean }) {
  const { t } = useTranslation();
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [category, setCategory] = useState(product?.category ?? '');
  const [unit, setUnit] = useState<Unit | ''>(product?.baseUnit ?? '');
  const [tried, setTried] = useState(false);
  // The busy button reacts a moment late; this stops a fast double tap from saving twice.
  const sending = useRef(false);
  const save = useSaveProduct(product?.id, () => leave('/products'));
  const categories = categoriesOf(products);

  const submit = () => {
    setTried(true);
    if (!name.trim() || !unit || sending.current) return;
    sending.current = true;
    save.mutate(
      { name: name.trim(), description: description.trim() || undefined, category: category.trim() || undefined, baseUnit: unit },
      { onSettled: () => (sending.current = false) },
    );
  };

  return (
    <>
      <Field label={t('menu.name')} value={name} onChangeText={setName} maxLength={150} error={tried && !name.trim() ? t('menu.nameRequired') : undefined} />
      <Field label={t('menu.description')} placeholder={t('common.optional')} value={description} onChangeText={setDescription} maxLength={1000} multiline />
      <Field label={t('products.category')} placeholder={t('common.optional')} value={category} onChangeText={setCategory} maxLength={100} />
      {categories.length > 0 && <Chips value={category} onChange={setCategory} options={categories.map((c) => ({ value: c, label: c }))} />}
      {tracked && product ? (
        <>
          <Txt variant="label">{t('products.baseUnitIs', { unit: product.baseUnit })}</Txt>
          <Txt variant="small" color="muted">{t('products.unitLocked')}</Txt>
        </>
      ) : (
        <>
          <Txt variant="label">{t('products.baseUnit')}</Txt>
          <Chips<Unit | ''> value={unit} onChange={setUnit} options={UNIT_LIST.map((u) => ({ value: u, label: u }))} />
          {tried && !unit && <Txt variant="small" color="outText">{t('products.unitRequired')}</Txt>}
        </>
      )}
      {save.error && (
        <Txt color="outText">{save.error instanceof ApiError && save.error.status === 409 ? t('products.nameUsed') : errorText(save.error, t)}</Txt>
      )}
      <Button title={t('products.save')} onPress={submit} busy={save.isPending} />
    </>
  );
}
