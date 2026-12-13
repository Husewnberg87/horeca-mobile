import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import { ApiError, mayHaveBeenRecorded } from '@/api/client';
import type { Recipe, Sale } from '@/api/types';
import { errorText } from '@/features/errorText';
import { useInventory, useRecipes, useRecordSale } from '@/features/queries';
import { TopBar } from '@/features/TopBar';
import { formatMoney, formatQuantity } from '@/lib/format';
import { cartTotal, useCart, type CartLine } from '@/store/cart';
import { fonts } from '@/theme';
import { useColors } from '@/theme/useColors';
import { Button, Field, Icon, Screen, Sheet, Txt, type IconName } from '@/ui';

export default function Sell() {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const recipes = useRecipes();
  const inventory = useInventory();
  const { lines, add, change } = useCart();
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  const sale = useRecordSale();
  // The busy button reacts a moment late; this stops a fast double tap from selling twice.
  const sending = useRef(false);
  const money = (n: number) => formatMoney(n, i18n.language);

  const out = new Set(inventory.data?.filter((i) => i.status === 'OUT_OF_STOCK').map((i) => i.id));
  const visible = recipes.data?.filter((r) => r.name.toLowerCase().includes(search.trim().toLowerCase()));

  const record = () => {
    if (sending.current) return;
    sending.current = true;
    sale.mutate(
      { items: lines.map((l) => ({ recipeId: l.recipeId, quantity: l.quantity })), note: note.trim() || undefined },
      { onSuccess: () => setNote(''), onSettled: () => (sending.current = false) },
    );
  };

  return (
    <>
      <Screen
        tabs
        header={<TopBar />}
        footer={
          lines.length > 0 && (
            // The panel reaches the screen edges, over the padding the footer has.
            <View style={{ gap: 10, margin: -16, padding: 16, backgroundColor: c.card, borderTopWidth: 1, borderColor: c.border, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
              <ScrollView style={{ maxHeight: 180 }} contentContainerStyle={{ gap: 8 }}>
                {lines.map((line) => (
                  <Line key={line.recipeId} line={line} change={change} />
                ))}
              </ScrollView>
              <Field label={t('sell.note')} placeholder={t('common.optional')} value={note} onChangeText={setNote} maxLength={500} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <View>
                  <Txt variant="small" color="muted">{t('sell.total')}</Txt>
                  <Txt variant="title">{money(cartTotal(lines))}</Txt>
                </View>
                <View style={{ flex: 1 }}>
                  <Button title={t('sell.record')} onPress={record} busy={sale.isPending} />
                </View>
              </View>
            </View>
          )
        }>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderRadius: 26, borderWidth: 1, borderColor: c.border, backgroundColor: c.card }}>
          <Icon name="magnify" color={c.muted} />
          <TextInput
            accessibilityLabel={t('sell.search')}
            placeholder={t('sell.search')}
            placeholderTextColor={c.muted}
            value={search}
            onChangeText={setSearch}
            style={{ flex: 1, fontFamily: fonts.regular, fontSize: 15, color: c.text, paddingVertical: 12 }}
          />
        </View>
        {recipes.isPending && <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />}
        {recipes.error && !recipes.data && (
          <>
            <Txt color="outText">{errorText(recipes.error, t)}</Txt>
            <Button title={t('common.retry')} kind="secondary" onPress={() => void recipes.refetch()} />
          </>
        )}
        {recipes.data?.length === 0 && <Txt>{t('sell.empty')}</Txt>}
        {!!recipes.data?.length && visible?.length === 0 && <Txt>{t('sell.none')}</Txt>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
          {visible?.map((recipe) => (
            <Tile
              key={recipe.id}
              recipe={recipe}
              out={recipe.ingredients.some((i) => out.has(i.inventoryId))}
              count={lines.find((l) => l.recipeId === recipe.id)?.quantity}
              onPress={() => add(recipe)}
            />
          ))}
        </View>
      </Screen>

      {sale.data && <Recorded sale={sale.data} onClose={sale.reset} />}
      {sale.error && <Failed error={sale.error} onClose={sale.reset} />}
    </>
  );
}

function Tile({ recipe, out, count, onPress }: { recipe: Recipe; out: boolean; count?: number; onPress: () => void }) {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const price = formatMoney(recipe.sellingPrice ?? 0, i18n.language);
  const label = [recipe.name, out ? t('sell.out') : price, !out && count ? t('sell.inOrder', { count }) : null].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: out }}
      disabled={out}
      onPress={onPress}
      style={({ pressed }) => ({
        width: '48%', minHeight: 128, padding: 14, gap: 8, justifyContent: 'space-between', borderWidth: 1, borderRadius: 16,
        borderColor: c.border, backgroundColor: out ? c.soft : c.card, opacity: pressed ? 0.8 : 1,
      })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: out ? c.card : c.soft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="coffee-outline" color={out ? c.muted : c.primary} />
        </View>
        {!out && !!count && (
          <View style={{ minWidth: 26, height: 26, paddingHorizontal: 4, borderRadius: 13, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Txt variant="label" color="onPrimary">{count}</Txt>
          </View>
        )}
      </View>
      <Txt variant="strong" color={out ? 'muted' : 'text'}>{recipe.name}</Txt>
      {out ? <Txt variant="small" color="outText">{t('sell.out')}</Txt> : <Txt variant="heading" color="primary">{price}</Txt>}
    </Pressable>
  );
}

function Line({ line, change }: { line: CartLine; change: (recipeId: number, delta: number) => void }) {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const step = (icon: IconName, label: string, delta: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => change(line.recipeId, delta)}
      style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={20} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Txt variant="strong">{line.name}</Txt>
        <Txt variant="small" color="muted">{t('sell.each', { price: formatMoney(line.price, i18n.language) })}</Txt>
      </View>
      {step('minus', t('sell.removeOne', { name: line.name }), -1)}
      <Quantity label={`${line.name}: ${line.quantity}`} value={line.quantity} />
      {step('plus', t('sell.addOne', { name: line.name }), 1)}
    </View>
  );
}

function Quantity({ label, value }: { label: string; value: number }) {
  return (
    <View accessible accessibilityLabel={label} style={{ minWidth: 32, alignItems: 'center' }}>
      <Txt variant="strong">{value}</Txt>
    </View>
  );
}

function Recorded({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const inventory = useInventory();
  const money = (n: number) => formatMoney(n, i18n.language);
  const low = sale.deductions.flatMap((d) => inventory.data?.filter((i) => i.id === d.inventoryId && i.status !== 'IN_STOCK') ?? []);
  return (
    <Sheet onClose={onClose}>
      <Txt variant="title">{t('sell.recorded')}</Txt>
      <Txt variant="figure">{money(sale.totalAmount)}</Txt>
      {sale.items.map((item) => (
        <Row key={item.id} left={`${item.recipeName} ×${item.quantity}`} right={money(item.lineTotal)} />
      ))}
      <Txt variant="label" color="muted">{t('sell.deducted')}</Txt>
      {sale.deductions.map((d) => (
        <Row key={d.inventoryId} left={d.productName} right={`-${formatQuantity(d.deducted, d.unit, i18n.language)}`} />
      ))}
      {low.length > 0 && (
        <View style={{ gap: 4 }}>
          <Txt variant="strong" color="lowText">{t('sell.lowTitle')}</Txt>
          {low.map((i) => (
            <Txt key={i.id} variant="small" color="lowText">
              {t('sell.lowLine', {
                name: i.productName,
                left: formatQuantity(i.currentQuantity, i.unit, i18n.language),
                min: formatQuantity(i.minimumStockThreshold, i.unit, i18n.language),
              })}
            </Txt>
          ))}
        </View>
      )}
      <Button title={t('sell.newSale')} onPress={onClose} />
    </Sheet>
  );
}

function Failed({ error, onClose }: { error: Error; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const shortages = error instanceof ApiError ? error.shortages : [];
  return (
    <Sheet onClose={onClose}>
      <Txt variant="title" color="outText">{t('sell.failed')}</Txt>
      {shortages.length > 0 ? (
        <>
          <Txt color="muted">{t('sell.failedHint')}</Txt>
          {shortages.map((s) => (
            <View key={s.inventoryId} style={{ gap: 2 }}>
              <Txt variant="strong">{s.productName}</Txt>
              <Txt variant="small" color="muted">{t('sell.requiredLine', { qty: formatQuantity(s.required, s.unit, i18n.language) })}</Txt>
              <Txt variant="small" color="outText">{t('sell.availableLine', { qty: formatQuantity(s.available, s.unit, i18n.language) })}</Txt>
            </View>
          ))}
        </>
      ) : (
        // Without a clear refusal the sale may still have gone through.
        <Txt color="muted">{mayHaveBeenRecorded(error) ? t('sell.unknown') : errorText(error, t)}</Txt>
      )}
      <Button title={t('sell.backToSell')} kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

function Row({ left, right }: { left: string; right: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Txt>{left}</Txt>
      <Txt>{right}</Txt>
    </View>
  );
}
