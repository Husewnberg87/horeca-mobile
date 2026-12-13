import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';
import { errorText } from '@/features/errorText';
import { useRecipe } from '@/features/queries';
import { RecipeForm } from '@/features/RecipeForm';
import { RecipeView } from '@/features/RecipeView';
import { canDo } from '@/lib/permissions';
import { useSession } from '@/store/session';
import { useColors } from '@/theme/useColors';
import { Button, Header, Screen, Txt } from '@/ui';

/** "/recipe/new" or "/recipe/7". Managers get the form, employees only read. */
export default function RecipeScreen() {
  const c = useColors();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const manager = useSession((s) => canDo(s.business?.myRole, 'editCatalogue'));
  const recipeId = id === 'new' ? undefined : Number(id);
  const recipe = useRecipe(recipeId);
  // Kept here: after a part-saved edit the form starts again from the server's recipe.
  const [partial, setPartial] = useState(0);
  const title = t(!manager ? 'menu.recipe' : recipeId === undefined ? 'menu.new' : 'menu.edit');

  return (
    <Screen header={<Header title={title} fallback="/menu" />}>
      {recipeId !== undefined && !recipe.data ? (
        recipe.error ? (
          <>
            <Txt color="outText">{errorText(recipe.error, t)}</Txt>
            <Button title={t('common.retry')} kind="secondary" onPress={() => void recipe.refetch()} />
          </>
        ) : (
          <ActivityIndicator color={c.primary} accessibilityLabel={t('common.loading')} />
        )
      ) : manager ? (
        <>
          {partial > 0 && <Txt color="outText">{t('menu.partial')}</Txt>}
          <RecipeForm
            key={partial}
            recipe={recipe.data}
            onPartial={async () => {
              await recipe.refetch();
              setPartial((n) => n + 1);
            }}
          />
        </>
      ) : (
        recipe.data && <RecipeView recipe={recipe.data} />
      )}
    </Screen>
  );
}
