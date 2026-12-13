import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';
import type { Recipe } from '@/api/types';
import { errorText } from '@/features/errorText';
import { useAllRecipes, useUpdateRecipe } from '@/features/queries';
import { TopBar } from '@/features/TopBar';
import { formatMoney } from '@/lib/format';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Chips, Screen, SearchField, Txt } from '@/ui';

export default function Menu() {
  const c = useColors();
  const { t } = useTranslation();
  const manager = useSession((s) => canDo(s.business?.myRole, 'editCatalogue'));
  const recipes = useAllRecipes();
  const restore = useUpdateRecipe();
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState<'active' | 'archived'>('active');
  const listed = recipes.data?.filter((r) => r.active === (shown === 'active')).sort((a, b) => a.name.localeCompare(b.name));
  const visible = listed?.filter((r) => r.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <Screen refresh tabs header={<TopBar />}>
      <Txt variant="title">{t('menu.title')}</Txt>
      <SearchField label={t('menu.search')} value={search} onChangeText={setSearch} />
      {manager && (
        <>
          <Chips value={shown} onChange={setShown} options={[{ value: 'active', label: t('menu.active') }, { value: 'archived', label: t('menu.archived') }]} />
          <Button title={t('menu.new')} icon="plus" onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: 'new' } })} />
        </>
      )}
      {recipes.isPending && <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />}
      {recipes.error && !recipes.data && (
        <>
          <Txt color="outText">{errorText(recipes.error, t)}</Txt>
          <Button title={t('common.retry')} kind="secondary" onPress={() => void recipes.refetch()} />
        </>
      )}
      {restore.error && <Txt color="outText">{errorText(restore.error, t)}</Txt>}
      {listed?.length === 0 && <Txt>{t(shown === 'active' ? 'menu.empty' : 'menu.noArchived')}</Txt>}
      {!!listed?.length && visible?.length === 0 && <Txt color="muted">{t('menu.none')}</Txt>}
      {visible?.map((recipe) => (
        <RecipeRow
          key={recipe.id}
          recipe={recipe}
          onRestore={recipe.active ? undefined : () => restore.mutate({ ...recipe, active: true })}
          busy={restore.isPending}
        />
      ))}
    </Screen>
  );
}

function RecipeRow({ recipe, onRestore, busy }: { recipe: Recipe; onRestore?: () => void; busy: boolean }) {
  const c = useColors();
  const { t, i18n } = useTranslation();
  const price = formatMoney(recipe.sellingPrice ?? 0, i18n.language);
  const count = t('menu.count', { count: recipe.ingredients.length });
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1, borderRadius: 16, borderColor: c.border, backgroundColor: c.card }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${recipe.name}, ${price}, ${count}`}
        onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })}
        style={({ pressed }) => ({ minHeight: 44, flex: 1, gap: 4, opacity: pressed ? 0.8 : 1 })}>
        <Txt variant="strong">{recipe.name}</Txt>
        <Txt variant="small" color="muted">{`${price} · ${count}`}</Txt>
      </Pressable>
      {onRestore && <Button title={t('menu.restore')} label={`${t('menu.restore')} ${recipe.name}`} kind="secondary" busy={busy} onPress={onRestore} />}
    </View>
  );
}
