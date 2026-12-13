import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ApiError, mayHaveBeenRecorded } from '@/api/client';
import type { InventoryItem, MovementType } from '@/api/types';
import { formatQuantity } from '@/lib/format';
import { parseMinimum, parseQuantity } from '@/lib/number';
import { compatibleUnits, convert, type Unit } from '@/lib/units';
import { Button, Chips, Field, Sheet, Txt } from '@/ui';
import { errorText } from './errorText';
import { useStockChange } from './queries';

export type StockMode = 'in' | 'waste' | 'adjust' | 'minimum';

const TITLE = { in: 'home.stockIn', waste: 'home.logWaste', adjust: 'stock.adjust', minimum: 'stock.setMinimum' } as const;
const SAVE = { in: 'stock.add', waste: 'stock.recordWaste', adjust: 'stock.saveAdjustment', minimum: 'stock.saveMinimum' } as const;

/** Stock in, waste, adjustment and minimum. Mount it only while open, so it starts empty. */
export function StockSheet({ item, mode, onClose }: { item: InventoryItem; mode: StockMode; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const [text, setText] = useState('');
  const [unit, setUnit] = useState<Unit>(item.unit);
  const [purchase, setPurchase] = useState<'PURCHASE' | 'RETURN'>('PURCHASE');
  const [direction, setDirection] = useState<'add' | 'remove'>('add');
  const [note, setNote] = useState('');
  const change = useStockChange(item.id);
  // The busy button reacts a moment late; this stops a fast double tap from saving twice.
  const sending = useRef(false);

  const minimum = mode === 'minimum';
  const removes = mode === 'waste' || (mode === 'adjust' && direction === 'remove');
  const quantity = minimum ? parseMinimum(text) : parseQuantity(text);
  const next = quantity === null || minimum ? null : item.currentQuantity + (removes ? -1 : 1) * convert(quantity, unit, item.unit);
  const tooMuch = next !== null && next < 0;
  const show = (n: number) => formatQuantity(n, item.unit, i18n.language);

  const save = () => {
    if (quantity === null || tooMuch || sending.current) return;
    sending.current = true;
    const movementType: MovementType = mode === 'in' ? purchase : mode === 'waste' ? 'WASTE' : 'MANUAL_ADJUSTMENT';
    change.mutate(
      minimum
        ? { kind: 'threshold', body: { minimumStockThreshold: quantity, unit } }
        : { kind: removes ? 'stock-out' : 'stock-in', body: { quantity, unit, movementType, note: note.trim() || undefined } },
      { onSuccess: onClose, onSettled: () => (sending.current = false) },
    );
  };

  const failure = () => {
    const error = change.error;
    const short = error instanceof ApiError ? error.shortages[0] : undefined;
    if (short) return t('stock.tooMuch', { qty: formatQuantity(short.available, short.unit, i18n.language) });
    // Without a clear refusal the change may still have been saved. Setting a minimum is safe to repeat.
    return !minimum && mayHaveBeenRecorded(error) ? t('stock.unknown') : errorText(error, t);
  };

  return (
    <Sheet onClose={onClose}>
      <Txt variant="title">{t(TITLE[mode])}</Txt>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Txt variant="strong">{item.productName}</Txt>
        <Txt variant="small" color="muted">{t('stock.onHandMin', { qty: show(item.currentQuantity), min: show(item.minimumStockThreshold) })}</Txt>
      </View>
      {mode === 'in' && (
        <Chips value={purchase} onChange={setPurchase} options={[{ value: 'PURCHASE', label: t('stock.purchase') }, { value: 'RETURN', label: t('stock.return') }]} />
      )}
      {mode === 'adjust' && (
        <Chips value={direction} onChange={setDirection} options={[{ value: 'add', label: t('stock.addChoice') }, { value: 'remove', label: t('stock.removeChoice') }]} />
      )}
      <Field
        label={t(minimum ? 'stock.minimumLabel' : 'stock.quantity')}
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        autoFocus
        error={tooMuch ? t('stock.tooMuch', { qty: show(item.currentQuantity) }) : text !== '' && quantity === null ? t(minimum ? 'stock.invalidMinimum' : 'stock.invalid') : undefined}
      />
      <Chips value={unit} onChange={setUnit} options={compatibleUnits(item.unit).map((u) => ({ value: u, label: u }))} />
      {!minimum && <Field label={t('stock.note')} placeholder={t('common.optional')} value={note} onChangeText={setNote} maxLength={500} />}
      {next !== null && !tooMuch && <Txt variant="strong" color="inText">{t('stock.newQuantity', { qty: show(next) })}</Txt>}
      {change.error && <Txt color="outText">{failure()}</Txt>}
      <Button title={t(SAVE[mode])} onPress={save} disabled={quantity === null || tooMuch} busy={change.isPending} />
      <Button title={t('common.cancel')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}
