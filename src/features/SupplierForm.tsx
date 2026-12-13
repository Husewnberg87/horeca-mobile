import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputProps } from 'react-native';
import { ApiError } from '@/api/client';
import type { Supplier, SupplierDraft } from '@/api/types';
import { isEmail } from '@/lib/email';
import { leave } from '@/lib/leave';
import { Button, Field, Sheet, Txt } from '@/ui';
import { errorText } from './errorText';
import { useDeleteSupplier, useSaveSupplier } from './queries';
import { productCount } from './supplierText';

const FIELDS: { key: keyof SupplierDraft; label: string; max: number; input?: TextInputProps }[] = [
  { key: 'name', label: 'menu.name', max: 150 },
  { key: 'contactPerson', label: 'suppliers.contactPerson', max: 150 },
  { key: 'phone', label: 'suppliers.phone', max: 50, input: { keyboardType: 'phone-pad' } },
  { key: 'email', label: 'suppliers.email', max: 255, input: { keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false } },
  { key: 'address', label: 'suppliers.address', max: 500 },
  { key: 'notes', label: 'suppliers.notes', max: 1000, input: { multiline: true } },
];

/** A new supplier, or `supplier` to change. */
export function SupplierForm({ supplier }: { supplier?: Supplier }) {
  const { t } = useTranslation();
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map((f) => [f.key, supplier?.[f.key] ?? ''])) as Record<keyof SupplierDraft, string>);
  const [tried, setTried] = useState(false);
  const [asking, setAsking] = useState(false);
  // The busy button reacts a moment late; this stops a fast double tap from saving twice.
  const sending = useRef(false);
  const save = useSaveSupplier(supplier?.id, () => leave('/suppliers'));
  // Closes the form and the deleted supplier's page, back to the list or the product it was opened from.
  const remove = useDeleteSupplier(() => router.dismiss(2));

  const email = values.email.trim();
  const errors: Partial<Record<keyof SupplierDraft, string>> = {
    name: values.name.trim() ? undefined : t('menu.nameRequired'),
    email: !email || isEmail(email) ? undefined : t('suppliers.invalidEmail'),
  };

  const submit = () => {
    setTried(true);
    if (errors.name || errors.email || sending.current) return;
    sending.current = true;
    // An empty field is left out, which is how the server clears it.
    const draft = Object.fromEntries(FIELDS.map((f) => [f.key, values[f.key].trim() || undefined])) as unknown as SupplierDraft;
    save.mutate(draft, { onSettled: () => (sending.current = false) });
  };

  return (
    <>
      {FIELDS.map((f) => (
        <Field
          key={f.key}
          label={t(f.label)}
          placeholder={f.key === 'name' ? undefined : t('common.optional')}
          value={values[f.key]}
          onChangeText={(text) => setValues((old) => ({ ...old, [f.key]: text }))}
          maxLength={f.max}
          error={tried ? errors[f.key] : undefined}
          {...f.input}
        />
      ))}
      {save.error && (
        <Txt color="outText">{save.error instanceof ApiError && save.error.status === 409 ? t('suppliers.nameUsed') : errorText(save.error, t)}</Txt>
      )}
      <Button title={t('suppliers.save')} onPress={submit} busy={save.isPending} />
      {supplier && <Button title={t('suppliers.delete')} icon="trash-can-outline" kind="secondary" onPress={() => setAsking(true)} />}
      {asking && supplier && (
        <Sheet onClose={() => setAsking(false)}>
          <Txt variant="title">{t('products.deleteAsk', { name: supplier.name })}</Txt>
          <Txt color="muted">{t('suppliers.deleteHint', { products: productCount(t, supplier.products.length) })}</Txt>
          {remove.error && <Txt color="outText">{errorText(remove.error, t)}</Txt>}
          <Button title={t('products.deleteConfirm')} busy={remove.isPending} onPress={() => remove.mutate(supplier.id)} />
          <Button title={t('common.cancel')} kind="secondary" onPress={() => setAsking(false)} />
        </Sheet>
      )}
    </>
  );
}
