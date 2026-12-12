import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ApiError } from '@/api/client';
import type { InventoryItem, Recipe, Sale } from '@/api/types';
import { useInventory, useRecipes, useRecordSale } from '@/features/queries';
import { TopBar } from '@/features/TopBar';
import { formatMoney, formatQuantity } from '@/lib/format';
import { cartTotal, useCart } from '@/store/cart';
import { useColors } from '@/theme';
import { Button, Card, Field, IconButton, Message, QueryState, Row, Screen, Sheet, StatusPill, Txt, useErrorText } from '@/ui';

export default function Sell() {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const recipes = useRecipes();
  const inventory = useInventory();
  const { lines, add, change, clear } = useCart();
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  const [done, setDone] = useState<Sale | null>(null);
  const sale = useRecordSale();
  const errorText = useErrorText();
  const money = (n: number) => formatMoney(n, i18n.language);

  const empty = new Set(inventory.data?.filter((i) => i.status === 'OUT_OF_STOCK').map((i) => i.id));
  const visible = recipes.data?.filter((r) => r.name.toLowerCase().includes(search.trim().toLowerCase()));

  const record = () =>
    sale.mutate(
      { items: lines.map((l) => ({ recipeId: l.recipeId, quantity: l.quantity })), note: note.trim() || undefined },
      {
        onSuccess: (result) => {
          setDone(result);
          setNote('');
          clear();
        },
      },
    );

  const shortages = sale.error instanceof ApiError ? sale.error.shortages : [];
  // Without an answer from the server the sale may still have been recorded.
  const unknown = sale.error instanceof ApiError && (sale.error.code === 'NETWORK' || sale.error.status >= 500);

  return (
    <>
      <Screen
        header={<TopBar />}
        onRefresh={recipes.refetch}
        footer={
          lines.length > 0 && (
            <View style={{ padding: 16, gap: 8, backgroundColor: c.card, borderTopWidth: 1, borderColor: c.border }}>
              {lines.map((l) => (
                <Row key={l.recipeId}>
                  <View style={{ flex: 1 }}>
                    <Txt bold numberOfLines={1}>{l.name}</Txt>
                    <Txt variant="small" color="muted">{t('sell.each', { price: money(l.price) })}</Txt>
                  </View>
                  <IconButton icon="minus" label={`- ${l.name}`} onPress={() => change(l.recipeId, -1)} />
                  <Txt bold>{String(l.quantity)}</Txt>
                  <IconButton icon="plus" label={`+ ${l.name}`} onPress={() => change(l.recipeId, 1)} />
                </Row>
              ))}
              <Field placeholder={`${t('sell.note')} ${t('common.optional')}`} value={note} onChangeText={setNote} maxLength={500} />
              <Row>
                <View>
                  <Txt variant="small" color="muted">{t('sell.total')}</Txt>
                  <Txt variant="title">{money(cartTotal(lines))}</Txt>
                </View>
                <Button title={t('sell.record')} onPress={record} busy={sale.isPending} style={{ flex: 1 }} />
              </Row>
            </View>
          )
        }>
        <Field placeholder={t('sell.search')} value={search} onChangeText={setSearch} />
        <QueryState query={recipes} />
        {recipes.data?.length === 0 && <Message icon="silverware-fork-knife" title={t('sell.empty')} />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
          {visible?.map((recipe) => (
            <Tile key={recipe.id} recipe={recipe} out={recipe.ingredients.some((i) => empty.has(i.inventoryId))} inCart={lines.find((l) => l.recipeId === recipe.id)?.quantity} onPress={() => add(recipe)} />
          ))}
        </View>
      </Screen>

      {done && (
        <Sheet visible onClose={() => setDone(null)}>
          <Txt variant="title">{t('sell.recorded')}</Txt>
          <Txt variant="figure">{money(done.totalAmount)}</Txt>
          {done.items.map((i) => (
            <Row key={i.id} style={{ justifyContent: 'space-between' }}>
              <Txt bold>{`${i.recipeName} ×${i.quantity}`}</Txt>
              <Txt>{money(i.lineTotal)}</Txt>
            </Row>
          ))}
          <Txt variant="label" color="muted">{t('sell.deducted')}</Txt>
          {done.deductions.map((d) => (
            <Row key={d.inventoryId} style={{ justifyContent: 'space-between' }}>
              <Txt>{d.productName}</Txt>
              <Txt>{`-${formatQuantity(d.deducted, d.unit, i18n.language)}`}</Txt>
            </Row>
          ))}
          <Button title={t('sell.newSale')} onPress={() => setDone(null)} />
        </Sheet>
      )}

      {sale.error && (
        <Sheet visible onClose={sale.reset}>
          <Txt variant="title" color="outText">{t('sell.failed')}</Txt>
          {shortages.length > 0 ? (
            <>
              <Txt color="muted">{t('sell.failedHint')}</Txt>
              <Txt bold>{t('sell.short', { count: shortages.length })}</Txt>
              {shortages.map((s) => (
                <ShortageRow key={s.inventoryId} shortage={s} item={inventory.data?.find((i) => i.id === s.inventoryId)} onStockIn={() => { sale.reset(); router.push(`/stock-item/${s.inventoryId}?action=in`); }} />
              ))}
            </>
          ) : (
            <Txt color="muted">{unknown ? t('sell.unknown') : errorText(sale.error)}</Txt>
          )}
          <Button title={t('sell.backToSell')} kind="secondary" onPress={sale.reset} />
        </Sheet>
      )}
    </>
  );
}

function Tile({ recipe, out, inCart, onPress }: { recipe: Recipe; out: boolean; inCart?: number; onPress: () => void }) {
  const c = useColors();
  const { t, i18n } = useTranslation();
  return (
    <Card onPress={onPress} style={{ width: '48%', minHeight: 112, justifyContent: 'space-between', opacity: out ? 0.6 : 1 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt bold style={{ flex: 1 }} numberOfLines={2}>{recipe.name}</Txt>
        {!!inCart && (
          <View style={{ minWidth: 26, height: 26, borderRadius: 13, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Txt variant="label" color="onPrimary">{String(inCart)}</Txt>
          </View>
        )}
      </Row>
      {/* The server has the final word, so an out item can still be tapped and shows the shortage. */}
      {out && <Txt variant="small" color="outText">{t('sell.out')}</Txt>}
      <Txt variant="heading" color="primary">{formatMoney(recipe.sellingPrice ?? 0, i18n.language)}</Txt>
    </Card>
  );
}

function ShortageRow({ shortage, item, onStockIn }: { shortage: { productName: string; required: number; available: number; unit: InventoryItem['unit'] }; item?: InventoryItem; onStockIn: () => void }) {
  const { t, i18n } = useTranslation();
  const q = (n: number) => formatQuantity(n, shortage.unit, i18n.language);
  return (
    <Card>
      <Row>
        <View style={{ flex: 1, gap: 4 }}>
          <Row style={{ gap: 8 }}>
            <Txt bold>{shortage.productName}</Txt>
            {item && item.status !== 'IN_STOCK' && <StatusPill status={item.status} />}
          </Row>
          <Txt variant="small" color="muted">{`${t('sell.required')}: ${q(shortage.required)}`}</Txt>
          <Txt variant="small" color="outText">{`${t('sell.available')}: ${q(shortage.available)}`}</Txt>
        </View>
        <Button title={t('home.stockIn')} compact icon="archive-outline" onPress={onStockIn} />
      </Row>
    </Card>
  );
}
