import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { ApiError } from '@/api/client';
import type { Ingredient, Recipe } from '@/api/types';
import { formatQuantity } from '@/lib/format';
import { parsePrice } from '@/lib/number';
import { useColors } from '@/theme/useColors';
import { Button, Field, Icon, Sheet, Txt } from '@/ui';
import { errorText } from './errorText';
import { IngredientSheet } from './IngredientSheet';
import { PartlySaved, useSaveRecipe, useUpdateRecipe } from './queries';

/** A new recipe, or `recipe` to change. */
export function RecipeForm({ recipe, onPartial }: { recipe?: Recipe; onPartial: () => Promise<void> }) {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const [name, setName] = useState(recipe?.name ?? '');
  const [price, setPrice] = useState(recipe?.sellingPrice?.toFixed(2) ?? '');
  const [description, setDescription] = useState(recipe?.description ?? '');
  const [ingredients, setIngredients] = useState<Ingredient[]>(recipe?.ingredients ?? []);
  // 'new' adds one; an ingredient changes that one.
  const [sheet, setSheet] = useState<Ingredient | 'new'>();
  const [asking, setAsking] = useState(false);
  const [tried, setTried] = useState(false);
  const save = useSaveRecipe(recipe);
  const archive = useUpdateRecipe();
  // The busy button reacts a moment late; this stops a fast double tap from saving twice.
  const sending = useRef(false);

  const amount = parsePrice(price);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/menu'));

  const submit = () => {
    setTried(true);
    if (!name.trim() || amount === null || ingredients.length === 0 || sending.current) return;
    sending.current = true;
    save.mutate(
      { name: name.trim(), description: description.trim() || undefined, sellingPrice: amount, ingredients },
      {
        onSuccess: leave,
        onError: (error) => {
          if (error instanceof PartlySaved) void onPartial();
        },
        onSettled: () => (sending.current = false),
      },
    );
  };

  const put = (ingredient: Ingredient) => {
    setIngredients((list) =>
      list.some((i) => i.inventoryId === ingredient.inventoryId)
        ? list.map((i) => (i.inventoryId === ingredient.inventoryId ? { ...i, ...ingredient } : i))
        : [...list, ingredient],
    );
    setSheet(undefined);
  };

  const failure = save.error ?? archive.error;

  return (
    <>
      <Field
        label={t('menu.name')}
        placeholder={t('menu.namePlaceholder')}
        value={name}
        onChangeText={setName}
        maxLength={150}
        error={tried && !name.trim() ? t('menu.nameRequired') : undefined}
      />
      <Field
        label={t('menu.price')}
        placeholder="0.00"
        value={price}
        onChangeText={setPrice}
        keyboardType="decimal-pad"
        error={tried && amount === null ? t(price.trim() ? 'menu.priceInvalid' : 'menu.priceRequired') : undefined}
      />
      <Field label={t('menu.description')} placeholder={t('common.optional')} value={description} onChangeText={setDescription} maxLength={1000} multiline />
      <Txt variant="heading">{t('menu.ingredients')}</Txt>
      {ingredients.map((i) => {
        const label = `${i.productName}, ${formatQuantity(i.quantity, i.unit, i18n.language)}`;
        return (
          <View key={i.inventoryId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card }}>
            <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => setSheet(i)} style={{ minHeight: 44, flex: 1 }}>
              <Txt variant="strong">{i.productName}</Txt>
              <Txt variant="small" color="muted">{formatQuantity(i.quantity, i.unit, i18n.language)}</Txt>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('menu.remove', { name: i.productName })}
              onPress={() => setIngredients((list) => list.filter((other) => other.inventoryId !== i.inventoryId))}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" color={c.muted} />
            </Pressable>
          </View>
        );
      })}
      {tried && ingredients.length === 0 && <Txt variant="small" color="outText">{t('menu.noIngredients')}</Txt>}
      <Button title={t('menu.addIngredient')} icon="plus" kind="secondary" onPress={() => setSheet('new')} />
      {/* A part-saved edit has its own message above the form. */}
      {failure && !(failure instanceof PartlySaved) && (
        <Txt color="outText">{failure instanceof ApiError && failure.status === 409 ? t('menu.nameUsed') : errorText(failure, t)}</Txt>
      )}
      <Button title={t('menu.save')} onPress={submit} busy={save.isPending} />
      {recipe?.active && <Button title={t('menu.archive')} icon="archive-outline" kind="secondary" onPress={() => setAsking(true)} />}

      {sheet && (
        <IngredientSheet
          editing={sheet === 'new' ? undefined : sheet}
          taken={ingredients.map((i) => i.inventoryId)}
          onDone={put}
          onClose={() => setSheet(undefined)}
        />
      )}
      {asking && recipe && (
        <Sheet onClose={() => setAsking(false)}>
          <Txt variant="title">{t('menu.archiveAsk', { name: recipe.name })}</Txt>
          <Txt color="muted">{t('menu.archiveHint')}</Txt>
          <Button
            title={t('menu.archiveConfirm')}
            busy={archive.isPending}
            onPress={() => archive.mutate({ ...recipe, active: false }, { onSuccess: leave, onError: () => setAsking(false) })}
          />
          <Button title={t('common.cancel')} kind="secondary" onPress={() => setAsking(false)} />
        </Sheet>
      )}
    </>
  );
}
