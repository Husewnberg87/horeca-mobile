import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { InventoryItem, MovementType, Unit } from '@/api/types';
import { formatQuantity } from '@/lib/format';
import { parseQuantity } from '@/lib/number';
import { compatibleUnits, convert } from '@/lib/units';
import { Button, Chips, Field, Sheet, Txt, useErrorText } from '@/ui';
import { useStockChange } from './queries';

export type StockMode = 'in' | 'waste';

/** Stock in (purchase or return) and log waste. Mount it only while open so it starts empty. */
export function StockSheet({ item, mode, onClose }: { item: InventoryItem; mode: StockMode; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const errorText = useErrorText();
  const [text, setText] = useState('');
  const [unit, setUnit] = useState<Unit>(item.unit);
  const [type, setType] = useState<MovementType>('PURCHASE');
  const [note, setNote] = useState('');
  const change = useStockChange(item.id, mode === 'in' ? 'stock-in' : 'stock-out');

  const quantity = parseQuantity(text);
  const valid = quantity !== null && quantity > 0;
  const next = valid ? item.currentQuantity + (mode === 'in' ? 1 : -1) * convert(quantity, unit, item.unit) : null;
  const tooMuch = next !== null && next < 0;
  const show = (n: number) => formatQuantity(n, item.unit, i18n.language);
  const title = mode === 'in' ? t('home.stockIn') : t('home.logWaste');

  const submit = () => {
    if (!valid || tooMuch) return;
    change.mutate(
      { quantity, unit, movementType: mode === 'in' ? type : 'WASTE', note: note.trim() || undefined },
      { onSuccess: onClose },
    );
  };

  return (
    <Sheet visible onClose={onClose}>
      <Txt variant="title">{title}</Txt>
      <Txt bold>{item.productName}</Txt>
      <Txt variant="small" color="muted">
        {t('stock.onHandMin', { qty: show(item.currentQuantity), min: show(item.minimumStockThreshold) })}
      </Txt>
      {mode === 'in' && (
        <Chips
          value={type}
          onChange={setType}
          options={[{ value: 'PURCHASE', label: t('stock.purchase') }, { value: 'RETURN', label: t('stock.return') }]}
        />
      )}
      <Field
        label={t('stock.quantity')}
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        autoFocus
        error={tooMuch ? t('stock.tooMuch', { qty: show(item.currentQuantity) }) : text !== '' && !valid ? t('stock.invalid') : undefined}
      />
      <Chips value={unit} onChange={setUnit} options={compatibleUnits(item.unit).map((u) => ({ value: u, label: u }))} />
      <Field label={`${t('stock.note')} ${t('common.optional')}`} value={note} onChangeText={setNote} maxLength={500} />
      {next !== null && !tooMuch && <Txt bold color="inText">{t('stock.newQuantity', { qty: show(next) })}</Txt>}
      {change.error && <Txt color="outText">{errorText(change.error)}</Txt>}
      <Button title={mode === 'in' ? t('stock.add') : title} onPress={submit} disabled={!valid || tooMuch} busy={change.isPending} />
      <Button title={t('common.cancel')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}
